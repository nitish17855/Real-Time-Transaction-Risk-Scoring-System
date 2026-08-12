import { v4 as uuidv4 } from 'uuid';
import { FeatureEngine } from '../utils/featureEngine.js';
import { pythonMLBridge } from './PythonMLBridge.js';
import { logger } from '../config/logger.js';

export class FraudDetectionService {
  constructor(bridge = pythonMLBridge) {
    this.bridge = bridge;
  }

  /**
   * Initializes the ML Bridge worker at backend startup.
   */
  async initialize() {
    await this.bridge.start();
  }

  /**
   * Evaluates banking transaction risk in real time using the Python ML model.
   *
   * @param {Object} transactionContext
   * @param {Object|null} transactionContext.senderAccount
   * @param {Object|null} transactionContext.receiverAccount
   * @param {string} transactionContext.type
   * @param {number} transactionContext.amount
   * @param {string} [customRequestId]
   */
  async evaluateRisk({ senderAccount, receiverAccount, type, amount }, customRequestId) {
    const requestId = customRequestId || `req_${uuidv4()}`;
    const startTime = Date.now();

    // 1. Feature Engineering (Exact training pipeline)
    const featureData = FeatureEngine.buildFeatureVector({
      senderAccount,
      receiverAccount,
      type,
      amount,
    });

    logger.debug(`[FRAUD SERVICE] Generated feature vector for ${requestId}:`, {
      type,
      amount,
      vector: featureData.featureVector,
    });

    // 2. Invoke Python ML Process over persistent stdin/stdout
    const mlResponse = await this.bridge.predict(requestId, featureData.featureMap);

    const totalServiceLatencyMs = Date.now() - startTime;

    logger.info(`🎯 ML Fraud Assessment Complete [${requestId}]`, {
      decision: mlResponse.decision,
      fraud_probability: mlResponse.fraud_probability,
      python_latency_ms: mlResponse.python_latency_ms,
      total_service_latency_ms: totalServiceLatencyMs,
    });

    return {
      requestId,
      rawFeatures: featureData.rawFeatures,
      engineeredFeatures: featureData.engineeredFeatures,
      featureVector: featureData.featureVector,
      prediction: mlResponse.prediction,
      fraudProbability: mlResponse.fraud_probability,
      decision: mlResponse.decision,
      predictionLatencyMs: mlResponse.python_latency_ms,
      totalLatencyMs: totalServiceLatencyMs,
    };
  }

  /**
   * Health Check utility.
   */
  getHealthStatus() {
    const isHealthy = this.bridge.isHealthy();
    return {
      status: isHealthy ? 'HEALTHY' : 'UNHEALTHY',
      service: 'FraudDetectionMLInference',
      ipcReady: this.bridge.isReady,
      pythonPid: this.bridge.pythonProcess?.pid || null,
    };
  }
}

export const fraudDetectionService = new FraudDetectionService();
