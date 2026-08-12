import { Kafka } from 'kafkajs';
import { EventEmitter } from 'events';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

class KafkaService extends EventEmitter {
  constructor() {
    super();
    this.kafka = null;
    this.producer = null;
    this.consumer = null;
    this.admin = null;
    this.isInitialized = false;

    // In-memory metrics
    this.metrics = {
      produced: 0,
      consumed: 0,
      predicted: 0,
      processed: 0,
      errors: 0,
      fraudCount: 0,
      legitCount: 0,
      latencySum: 0,
      avgLatencyMs: 0,
      kafkaLag: 0,
      processingRate: 0, // transactions per second
    };

    // Tracking processing rate
    this.processedInLastWindow = 0;
    this.rateInterval = null;
    this.lagInterval = null;
  }

  async initialize() {
    if (env.USE_KAFKA !== 'true') {
      logger.info('Kafka is disabled (USE_KAFKA=false). Skipping initialization.');
      return;
    }

    if (this.isInitialized) return;

    logger.info(`🔌 Initializing Kafka Client connecting to: ${env.KAFKA_BOOTSTRAP_SERVERS}`);

    try {
      this.kafka = new Kafka({
        clientId: 'risk-detection-backend',
        brokers: env.KAFKA_BOOTSTRAP_SERVERS
          .split(',')
          .map(broker => broker.trim()),
        ssl: true,
        sasl: {
          mechanism: 'scram-sha-256',
          username: env.KAFKA_USERNAME,
          password: env.KAFKA_PASSWORD,
        },
        retry: {
          initialRetryTime: 300,
          retries: 10,
        },
      });

      this.admin = this.kafka.admin();
      await this.admin.connect();
      logger.info('✅ Kafka Admin connected.');

      // 1. Create topics if they don't exist
      const existingTopics = await this.admin.listTopics();
      const topicsToCreate = [];

      if (!existingTopics.includes('transactions')) {
        topicsToCreate.push({
          topic: 'transactions',
          numPartitions: 1,
          replicationFactor: 1,
        });
      }

      if (!existingTopics.includes('ml-telemetry')) {
        topicsToCreate.push({
          topic: 'ml-telemetry',
          numPartitions: 1,
          replicationFactor: 1,
        });
      }

      if (topicsToCreate.length > 0) {
        await this.admin.createTopics({
          topics: topicsToCreate,
        });
        logger.info(`✅ Created Kafka topics: ${topicsToCreate.map((t) => t.topic).join(', ')}`);
      } else {
        logger.info('ℹ️ Kafka topics already exist.');
      }

      // 2. Initialize Producer
      this.producer = this.kafka.producer();
      await this.producer.connect();
      logger.info('✅ Kafka Producer connected.');

      // 3. Initialize Telemetry Consumer
      this.consumer = this.kafka.consumer({ groupId: 'backend-telemetry-group' });
      await this.consumer.connect();
      await this.consumer.subscribe({ topic: 'ml-telemetry', fromBeginning: false });

      await this.consumer.run({
        eachMessage: async ({ message }) => {
          try {
            const payload = JSON.parse(message.value.toString());
            this.handleTelemetryMessage(payload);
          } catch (err) {
            logger.error('Error parsing telemetry message:', { error: err.message });
          }
        },
      });
      logger.info('✅ Kafka Telemetry Consumer running.');

      // 4. Start Metrics & Lag tracking loops
      this.startMetricsIntervals();

      this.isInitialized = true;
    } catch (error) {
      logger.error('❌ Failed to initialize Kafka:', { error: error.message });
      throw error;
    }
  }

  handleTelemetryMessage(payload) {
    const { event, transactionId, timestamp, data } = payload;

    // Log the message to the console for visibility
    logger.info(`[KAFKA STREAM] ${event} - ID: ${transactionId}`, data);

    // Emit event for SSE
    this.emit('stream-event', {
      type: event,
      transactionId,
      timestamp,
      data,
    });

    if (event === 'CONSUMED') {
      this.metrics.consumed++;
    } else if (event === 'PREDICTED') {
      this.metrics.predicted++;
      this.metrics.processed++;
      this.processedInLastWindow++;

      if (data) {
        if (data.decision === 'REJECT') {
          this.metrics.fraudCount++;
        } else {
          this.metrics.legitCount++;
        }

        if (data.latencyMs) {
          this.metrics.latencySum += data.latencyMs;
          this.metrics.avgLatencyMs = Math.round(this.metrics.latencySum / this.metrics.processed);
        }
      }
    } else if (event === 'ERROR') {
      this.metrics.errors++;
    }
  }

  async sendTransaction(transactionData) {
    if (!this.isInitialized || !this.producer) {
      await this.initialize();
    }

    const payload = {
      transactionId: transactionData.reference,
      type: transactionData.type,
      amount: transactionData.amount,
      senderAccount: transactionData.senderAccount,
      receiverAccount: transactionData.receiverAccount,
      isStressTest: transactionData.isStressTest || false,
      step: transactionData.step || 1,
      oldbalanceOrg: transactionData.oldbalanceOrg,
      newbalanceOrig: transactionData.newbalanceOrig,
      oldbalanceDest: transactionData.oldbalanceDest,
      newbalanceDest: transactionData.newbalanceDest,
      timestamp: new Date().toISOString(),
    };

    await this.producer.send({
      topic: 'transactions',
      messages: [
        {
          key: payload.transactionId,
          value: JSON.stringify(payload),
        },
      ],
    });

    this.metrics.produced++;

    // Emit PRODUCED event immediately to SSE
    const streamEvent = {
      type: 'PRODUCED',
      transactionId: payload.transactionId,
      timestamp: payload.timestamp,
      data: {
        type: payload.type,
        amount: payload.amount,
      },
    };
    this.emit('stream-event', streamEvent);
  }

  startMetricsIntervals() {
    // 1. Processing rate tracking (every 2 seconds)
    this.rateInterval = setInterval(() => {
      this.metrics.processingRate = Math.round(this.processedInLastWindow / 2);
      this.processedInLastWindow = 0;
    }, 2000);

    // 2. Kafka Lag monitoring (every 2 seconds)
    this.lagInterval = setInterval(async () => {
      try {
        if (!this.admin) return;

        // Query the latest offsets for the "transactions" topic
        const topicOffsets = await this.admin.fetchTopicOffsets('transactions');
        const latestOffset = parseInt(topicOffsets[0]?.offset || '0', 10);

        // Query the committed offsets for the Python consumer group
        // We use "python-ml-consumer-group" as the group id for the Python worker
        const groupOffsets = await this.admin.fetchConsumerGroupOffsets({
          groupId: 'python-ml-consumer-group',
          topics: ['transactions'],
        });

        const committedOffset = parseInt(groupOffsets[0]?.offset || '0', 10);

        // Lag is latest offset minus committed offset
        this.metrics.kafkaLag = Math.max(0, latestOffset - committedOffset);
      } catch (err) {
        // Suppress logs if consumer group doesn't exist yet (before Python worker starts/commits)
        if (!err.message.includes('coordinator is not available')) {
          logger.debug('Error checking Kafka lag:', { error: err.message });
        }
      }
    }, 2000);
  }

  getMetrics() {
    return {
      ...this.metrics,
      useKafka: env.USE_KAFKA === 'true',
    };
  }

  async shutdown() {
    if (this.rateInterval) clearInterval(this.rateInterval);
    if (this.lagInterval) clearInterval(this.lagInterval);

    try {
      if (this.producer) await this.producer.disconnect();
      if (this.consumer) await this.consumer.disconnect();
      if (this.admin) await this.admin.disconnect();
      logger.info('🛑 Kafka connections disconnected cleanly.');
    } catch (err) {
      logger.error('Error disconnecting Kafka:', { error: err.message });
    }
  }
}

export const kafkaService = new KafkaService();
