import db from '../config/db.js';
import { predictionLogs } from '../db/schema.js';

export class PredictionLogRepository {
  async createLog(logData, tx = db) {
    const [log] = await tx
      .insert(predictionLogs)
      .values({
        transactionId: logData.transactionId,
        step: logData.step || 1,
        type: logData.type,
        amount: String(logData.amount),
        oldbalanceOrg: String(logData.oldbalanceOrg),
        newbalanceOrig: String(logData.newbalanceOrig),
        oldbalanceDest: String(logData.oldbalanceDest),
        newbalanceDest: String(logData.newbalanceDest),
        prediction: logData.prediction,
        fraudProbability: String(logData.fraudProbability),
        decision: logData.decision,
        predictionLatencyMs: logData.predictionLatencyMs,
        transactionLatencyMs: logData.transactionLatencyMs || null,
      })
      .returning();
    return log;
  }
}

export const predictionLogRepository = new PredictionLogRepository();
