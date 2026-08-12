import { stressTestService } from '../services/StressTestService.js';
import { fraudDetectionService } from '../services/FraudDetectionService.js';
import db from '../config/db.js';
import { transactions, predictionLogs, fraudAlerts } from '../db/schema.js';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { kafkaService } from '../services/KafkaService.js';


const generateStressReference = () => {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `STR-${dateStr}-${randomHex}`;
};

export class StressTestController {
  start(req, res, next) {
    try {
      const { rate, duration, customData } = req.body;
      if (!rate || !duration) {
        return res.status(400).json({ success: false, error: 'Rate and duration are required.' });
      }

      const session = stressTestService.startSimulation({
        rate: Number(rate),
        duration: Number(duration),
        customData,
      });

      return res.status(200).json({ success: true, data: session });
    } catch (error) {
      next(error);
    }
  }

  stop(req, res, next) {
    try {
      const session = stressTestService.stopSimulation();
      return res.status(200).json({ success: true, data: session });
    } catch (error) {
      next(error);
    }
  }

  status(req, res, next) {
    try {
      const session = stressTestService.getSimulationStatus();
      return res.status(200).json({ success: true, data: session });
    } catch (error) {
      next(error);
    }
  }

  async evaluate(req, res, next) {
    try {
      const { step, type, amount, oldbalanceOrg, newbalanceOrig, oldbalanceDest, newbalanceDest } = req.body;

      const reference = generateStressReference();

      if (env.USE_KAFKA === 'true') {
        // Insert pending transaction record in postgres
        await db
          .insert(transactions)
          .values({
            reference,
            senderAccountId: null,
            receiverAccountId: null,
            amount: String(amount),
            type: type,
            status: 'PENDING',
            oldBalanceOrig: String(oldbalanceOrg),
            newBalanceOrig: String(newbalanceOrig),
            oldBalanceDest: String(oldbalanceDest),
            newBalanceDest: String(newbalanceDest),
          });

        // Publish to Kafka
        await kafkaService.sendTransaction({
          reference,
          type,
          amount: Number(amount),
          senderAccount: null,
          receiverAccount: null,
          oldbalanceOrg: Number(oldbalanceOrg),
          newbalanceOrig: Number(newbalanceOrig),
          oldbalanceDest: Number(oldbalanceDest),
          newbalanceDest: Number(newbalanceDest),
          isStressTest: true,
          step: Number(step) || 1,
        });

        return res.status(202).json({
          success: true,
          data: {
            reference,
            status: 'PROCESSING',
            decision: 'PROCESSING',
            latencyMs: 0,
          },
        });
      }

      // 1. Evaluate ML Fraud Risk using Mock Account objects
      const mlAssessmentResult = await fraudDetectionService.evaluateRisk(
        {
          senderAccount: { currentBalance: oldbalanceOrg },
          receiverAccount: { currentBalance: oldbalanceDest },
          type,
          amount: Number(amount),
        },
        reference
      );


      // 2. ACID Drizzle PostgreSQL Database Transaction
      const dbResult = await db.transaction(async (tx) => {
        // Create Transaction Row
        const [txn] = await tx
          .insert(transactions)
          .values({
            reference,
            senderAccountId: null,
            receiverAccountId: null,
            amount: String(amount),
            type: type,
            status: mlAssessmentResult.decision === 'REJECT' ? 'FAILED_FRAUD' : 'SUCCESS',
            oldBalanceOrig: String(oldbalanceOrg),
            newBalanceOrig: String(newbalanceOrig),
            oldBalanceDest: String(oldbalanceDest),
            newBalanceDest: String(newbalanceDest),
          })
          .returning();

        // Create Prediction Log Row
        const [predLog] = await tx
          .insert(predictionLogs)
          .values({
            transactionId: txn.id,
            step: Number(step) || 1,
            type: type,
            amount: String(amount),
            oldbalanceOrg: String(oldbalanceOrg),
            newbalanceOrig: String(newbalanceOrig),
            oldbalanceDest: String(oldbalanceDest),
            newbalanceDest: String(newbalanceDest),
            prediction: mlAssessmentResult.prediction,
            fraudProbability: String(mlAssessmentResult.fraudProbability),
            decision: mlAssessmentResult.decision,
            predictionLatencyMs: mlAssessmentResult.predictionLatencyMs,
            transactionLatencyMs: mlAssessmentResult.totalLatencyMs,
          })
          .returning();

        // Create Fraud Alert Row if decision is REJECT
        let alert = null;
        if (mlAssessmentResult.decision === 'REJECT') {
          [alert] = await tx
            .insert(fraudAlerts)
            .values({
              predictionLogId: predLog.id,
              accountId: null,
              severity: 'CRITICAL',
              reason: `Stress Test: High anomaly probability ${mlAssessmentResult.fraudProbability} for ${type} of $${amount}`,
              status: 'OPEN',
            })
            .returning();
        }

        return { txn, predLog, alert };
      });

      return res.status(200).json({
        success: true,
        data: {
          reference,
          status: dbResult.txn.status,
          decision: mlAssessmentResult.decision,
          fraudProbability: mlAssessmentResult.fraudProbability,
          latencyMs: mlAssessmentResult.totalLatencyMs,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

export const stressTestController = new StressTestController();
