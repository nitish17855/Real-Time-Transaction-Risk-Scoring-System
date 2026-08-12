import crypto from 'crypto';
import db from '../config/db.js';
import { env } from '../config/env.js';
import { kafkaService } from './KafkaService.js';
import { TransactionValidator } from '../validators/TransactionValidator.js';
import { accountRepository } from '../repositories/AccountRepository.js';
import { transactionRepository } from '../repositories/TransactionRepository.js';
import { predictionLogRepository } from '../repositories/PredictionLogRepository.js';
import { fraudAlertRepository } from '../repositories/FraudAlertRepository.js';
import { fraudDetectionService } from './FraudDetectionService.js';
import { riskDecisionEngine } from './RiskDecisionEngine.js';
import { logger } from '../config/logger.js';
import {
  FraudRejectedError,
  VersionConflictError,
  InsufficientBalanceError,
  AccountSuspendedError,
} from '../utils/errors.js';


export class TransactionService {
  /**
   * Generates a unique banking transaction reference (e.g., TXN-20260801-7F8A2B9C).
   */
  generateReference() {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `TXN-${dateStr}-${randomHex}`;
  }

  /**
   * Main Transaction Orchestrator supporting TRANSFER, PAYMENT, CASH_IN, CASH_OUT, DEBIT.
   */
  async executeTransaction(params) {
    const { userId, type, amount } = params;
    const reference = this.generateReference();
    const startTime = Date.now();

    logger.info(`💸 Initiating Banking Transaction [${reference}]`, { type, amount, userId });

    // 1 & 2. Pre-validate Banking Business Rules
    const validated = await TransactionValidator.validateTransaction(params);
    const { senderAccount: initialSender, receiverAccount: initialReceiver } = validated;

    // 3 & 4. Record Initial Transaction with status PENDING
    const pendingTxn = await transactionRepository.createPendingTransaction({
      reference,
      senderAccountId: initialSender?.id || null,
      receiverAccountId: initialReceiver?.id || null,
      amount,
      type,
    });

    if (env.USE_KAFKA === 'true') {
      let oldbalanceOrg = initialSender ? Number(initialSender.currentBalance) : 0;
      let newbalanceOrig = oldbalanceOrg;
      if (type === 'CASH_IN') {
        newbalanceOrig = oldbalanceOrg + amount;
      } else {
        newbalanceOrig = Math.max(0, oldbalanceOrg - amount);
      }

      let oldbalanceDest = initialReceiver ? Number(initialReceiver.currentBalance) : 0;
      let newbalanceDest = oldbalanceDest;
      if (type === 'TRANSFER') {
        newbalanceDest = oldbalanceDest + amount;
      } else if (type === 'CASH_IN') {
        newbalanceDest = Math.max(0, oldbalanceDest - amount);
      }

      const kafkaPayload = {
        reference,
        type,
        amount,
        senderAccount: initialSender,
        receiverAccount: initialReceiver,
        oldbalanceOrg,
        newbalanceOrig,
        oldbalanceDest,
        newbalanceDest,
        isStressTest: false,
        step: 1,
      };

      await kafkaService.sendTransaction(kafkaPayload);

      return {
        reference,
        status: 'PROCESSING',
        decision: 'PROCESSING',
        kafkaMode: true,
        message: 'Transaction accepted and queued in Kafka pipeline.',
        amount,
        type,
        balances: {
          senderOldBalance: oldbalanceOrg.toFixed(2),
          senderNewBalance: newbalanceOrig.toFixed(2),
          receiverOldBalance: oldbalanceDest.toFixed(2),
          receiverNewBalance: newbalanceDest.toFixed(2),
        },
        riskAssessment: {
          decision: 'PROCESSING',
          fraudProbability: 0,
          prediction: 0,
          features: {
            raw: {
              amount,
              oldbalanceOrg,
              newbalanceOrig,
              oldbalanceDest,
              newbalanceDest,
            },
            engineered: {
              sender_balance_change: oldbalanceOrg - newbalanceOrig,
              receiver_balance_change: newbalanceDest - oldbalanceDest,
            },
            vector: [],
          },
        },
        metrics: {
          predictionLatencyMs: 0,
          totalTransactionLatencyMs: Date.now() - startTime,
        },
        createdAt: pendingTxn.createdAt,
      };
    }


    let mlAssessmentResult = null;

    try {
      // 5. Start Atomic Drizzle PostgreSQL Database Transaction
      const result = await db.transaction(async (tx) => {
        // 6. Acquire Pessimistic Row Locks (FOR UPDATE)
        let lockedSender = null;
        let lockedReceiver = null;

        if (initialSender) {
          lockedSender = await accountRepository.findByIdWithLock(initialSender.id, tx);
          if (!lockedSender) {
            throw new Error('Sender account lock acquisition failed');
          }
          if (lockedSender.status !== 'ACTIVE') {
            throw new AccountSuspendedError(`Sender account status is ${lockedSender.status}`);
          }
        }

        if (initialReceiver) {
          lockedReceiver = await accountRepository.findByIdWithLock(initialReceiver.id, tx);
          if (!lockedReceiver) {
            throw new Error('Receiver account lock acquisition failed');
          }
          if (lockedReceiver.status !== 'ACTIVE') {
            throw new AccountSuspendedError(`Receiver account status is ${lockedReceiver.status}`);
          }
        }

        // 7 & 8. Validate latest locked balances and optimistic version
        const oldbalanceOrg = lockedSender ? Number(lockedSender.currentBalance) : 0;
        const oldbalanceDest = lockedReceiver ? Number(lockedReceiver.currentBalance) : 0;

        if (type !== 'CASH_IN' && lockedSender && oldbalanceOrg < amount) {
          throw new InsufficientBalanceError(
            `Insufficient funds. Available: ${oldbalanceOrg.toFixed(2)}, Required: ${amount.toFixed(2)}`
          );
        }

        // 9-13. ML Fraud Risk Evaluation (calls FraudDetectionService ➔ PythonMLBridge ➔ predict.py)
        mlAssessmentResult = await fraudDetectionService.evaluateRisk(
          {
            senderAccount: lockedSender,
            receiverAccount: lockedReceiver,
            type,
            amount,
          },
          reference
        );

        // 14 & 15. Risk Decision Engine Evaluation
        const decisionResult = riskDecisionEngine.evaluate(mlAssessmentResult.fraudProbability);
        const { decision, prediction, severity, reason } = decisionResult;

        // ----------------------------------------------------
        // BRANCH A: REJECT (Critical ML Fraud Risk)
        // ----------------------------------------------------
        if (decision === 'REJECT') {
          // Update transaction record in DB to FAILED_FRAUD
          await transactionRepository.updateTransactionStatus(
            pendingTxn.id,
            {
              status: 'FAILED_FRAUD',
              oldBalanceOrig: oldbalanceOrg,
              newBalanceOrig: oldbalanceOrg,
              oldBalanceDest: oldbalanceDest,
              newBalanceDest: oldbalanceDest,
            },
            tx
          );

          // Store PredictionLog
          const predLog = await predictionLogRepository.createLog(
            {
              transactionId: pendingTxn.id,
              step: 1,
              type,
              amount,
              oldbalanceOrg,
              newbalanceOrig: oldbalanceOrg,
              oldbalanceDest,
              newbalanceDest: oldbalanceDest,
              prediction: 1,
              fraudProbability: mlAssessmentResult.fraudProbability,
              decision: 'REJECT',
              predictionLatencyMs: mlAssessmentResult.predictionLatencyMs,
              transactionLatencyMs: Date.now() - startTime,
            },
            tx
          );

          // Create FraudAlert (CRITICAL)
          const alert = await fraudAlertRepository.createAlert(
            {
              predictionLogId: predLog.id,
              accountId: lockedSender?.id || lockedReceiver?.id || null,
              severity: 'CRITICAL',
              reason,
              status: 'OPEN',
            },
            tx
          );

          // Throw FraudRejectedError to trigger Drizzle ROLLBACK for balance safety
          throw new FraudRejectedError(reason, {
            reference,
            status: 'FAILED_FRAUD',
            decision: 'REJECT',
            fraudProbability: mlAssessmentResult.fraudProbability,
            alertReference: alert.id,
            features: {
              raw: mlAssessmentResult.rawFeatures,
              engineered: mlAssessmentResult.engineeredFeatures,
              vector: mlAssessmentResult.featureVector,
            },
            predictionLatencyMs: mlAssessmentResult.predictionLatencyMs,
          });
        }

        // ----------------------------------------------------
        // BRANCH B & C: APPROVE or REVIEW (Update Balances)
        // ----------------------------------------------------
        let newbalanceOrig = oldbalanceOrg;
        let newbalanceDest = oldbalanceDest;

        if (type === 'CASH_IN') {
          newbalanceOrig = oldbalanceOrg + amount;
        } else if (type === 'TRANSFER') {
          newbalanceOrig = oldbalanceOrg - amount;
          newbalanceDest = oldbalanceDest + amount;
        } else {
          // CASH_OUT, PAYMENT, DEBIT
          newbalanceOrig = oldbalanceOrg - amount;
        }

        // Apply Balance Mutations with Optimistic Version Checking
        if (lockedSender) {
          const updatedSender = await accountRepository.updateBalance(
            lockedSender.id,
            newbalanceOrig.toFixed(2),
            lockedSender.version,
            tx
          );
          if (!updatedSender) {
            throw new VersionConflictError('Concurrency lock conflict on sender account. Please retry.');
          }
        }

        if (lockedReceiver && type === 'TRANSFER') {
          const updatedReceiver = await accountRepository.updateBalance(
            lockedReceiver.id,
            newbalanceDest.toFixed(2),
            lockedReceiver.version,
            tx
          );
          if (!updatedReceiver) {
            throw new VersionConflictError('Concurrency lock conflict on receiver account. Please retry.');
          }
        }

        // Update Transaction record status to SUCCESS
        const updatedTxn = await transactionRepository.updateTransactionStatus(
          pendingTxn.id,
          {
            status: 'SUCCESS',
            oldBalanceOrig: oldbalanceOrg,
            newBalanceOrig: newbalanceOrig,
            oldBalanceDest: oldbalanceDest,
            newBalanceDest: newbalanceDest,
          },
          tx
        );

        // Store PredictionLog
        const predLog = await predictionLogRepository.createLog(
          {
            transactionId: pendingTxn.id,
            step: 1,
            type,
            amount,
            oldbalanceOrg,
            newbalanceOrig,
            oldbalanceDest,
            newbalanceDest,
            prediction,
            fraudProbability: mlAssessmentResult.fraudProbability,
            decision,
            predictionLatencyMs: mlAssessmentResult.predictionLatencyMs,
            transactionLatencyMs: Date.now() - startTime,
          },
          tx
        );

        // Create FraudAlert if decision is REVIEW
        let alertRecord = null;
        if (decision === 'REVIEW') {
          alertRecord = await fraudAlertRepository.createAlert(
            {
              predictionLogId: predLog.id,
              accountId: lockedSender?.id || lockedReceiver?.id || null,
              severity: 'HIGH',
              reason,
              status: 'OPEN',
            },
            tx
          );
        }

        return {
          reference: updatedTxn.reference,
          status: 'SUCCESS',
          decision,
          manualReview: decision === 'REVIEW',
          alertId: alertRecord?.id || null,
          amount: updatedTxn.amount,
          type: updatedTxn.type,
          balances: {
            senderOldBalance: oldbalanceOrg.toFixed(2),
            senderNewBalance: newbalanceOrig.toFixed(2),
            receiverOldBalance: oldbalanceDest.toFixed(2),
            receiverNewBalance: newbalanceDest.toFixed(2),
          },
          riskAssessment: {
            decision,
            fraudProbability: mlAssessmentResult.fraudProbability,
            prediction: mlAssessmentResult.prediction,
            features: {
              raw: mlAssessmentResult.rawFeatures,
              engineered: mlAssessmentResult.engineeredFeatures,
              vector: mlAssessmentResult.featureVector,
            },
          },
          metrics: {
            predictionLatencyMs: mlAssessmentResult.predictionLatencyMs,
            totalTransactionLatencyMs: Date.now() - startTime,
          },
          createdAt: updatedTxn.createdAt,
        };
      });

      logger.info(`✅ Banking Transaction Executed Successfully [${reference}]`, {
        decision: result.decision,
        manualReview: result.manualReview,
      });

      return result;
    } catch (err) {
      logger.warn(`❌ Transaction Execution Failed/Rolled Back [${reference}]`, {
        errorName: err.name,
        errorMessage: err.message,
      });

      // Handle Fraud Rejection Response
      if (err instanceof FraudRejectedError) {
        throw err;
      }

      // Handle System/Validation Rollback
      try {
        await transactionRepository.updateTransactionStatus(pendingTxn.id, {
          status: err instanceof InsufficientBalanceError || err instanceof AccountSuspendedError ? 'FAILED_VALIDATION' : 'FAILED_SYSTEM',
        });
      } catch (updateErr) {
        logger.error('Failed to update transaction status after rollback:', { error: updateErr.message });
      }

      throw err;
    }
  }
}

export const transactionService = new TransactionService();
