import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { kafkaService } from '../services/KafkaService.js';

export class ConfigController {
  getPipelineConfig(req, res) {
    return res.status(200).json({
      success: true,
      data: {
        useKafka: env.USE_KAFKA === 'true',
      },
    });
  }

  async setPipelineConfig(req, res, next) {
    try {
      const { useKafka } = req.body;
      const isKafka = useKafka === true || useKafka === 'true';
      
      env.USE_KAFKA = isKafka ? 'true' : 'false';
      logger.info(`🔄 Pipeline processing mode switched to: ${isKafka ? 'KAFKA' : 'DIRECT (IPC)'}`);

      if (isKafka) {
        // Asynchronously initialize Kafka to ensure topics and connections are set up
        await kafkaService.initialize();
      }

      return res.status(200).json({
        success: true,
        data: {
          useKafka: env.USE_KAFKA === 'true',
        },
      });
    } catch (error) {
      next(error);
    }
  }

  getKafkaMetrics(req, res) {
    return res.status(200).json({
      success: true,
      data: kafkaService.getMetrics(),
    });
  }

  streamKafkaEvents(req, res) {
    // Set headers for Server-Sent Events (SSE)
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');

    // Flush headers immediately
    res.flushHeaders();

    const onEvent = (eventData) => {
      res.write(`data: ${JSON.stringify(eventData)}\n\n`);
    };

    kafkaService.on('stream-event', onEvent);

    // Also send an initial heartbeat / metrics update
    res.write(`data: ${JSON.stringify({ type: 'HEARTBEAT', metrics: kafkaService.getMetrics() })}\n\n`);

    // Clean up when client disconnects
    req.on('close', () => {
      kafkaService.off('stream-event', onEvent);
      res.end();
    });
  }
}

export const configController = new ConfigController();
