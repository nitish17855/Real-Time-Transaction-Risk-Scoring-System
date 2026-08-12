import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export function generateDynamicTransactions(count) {
  const transactions = [];

  for (let i = 0; i < count; i++) {
    const rand = Math.random();
    let type;
    if (rand < 0.40) type = 'TRANSFER';
    else if (rand < 0.70) type = 'CASH_OUT';
    else if (rand < 0.85) type = 'PAYMENT';
    else if (rand < 0.95) type = 'CASH_IN';
    else type = 'DEBIT';

    let amount = 0;
    let oldbalanceOrg = 0;
    let newbalanceOrig = 0;
    let oldbalanceDest = 0;
    let newbalanceDest = 0;

    // 2% fraud rate, only on TRANSFER and CASH_OUT
    const isFraud = Math.random() < 0.02 && (type === 'TRANSFER' || type === 'CASH_OUT');

    if (isFraud) {
      // Paysim fraud pattern: high amount, clears out sender's balance, destination mismatch
      amount = Number((50000 + Math.random() * 150000).toFixed(2));
      oldbalanceOrg = amount;
      newbalanceOrig = 0;
      oldbalanceDest = 0;
      newbalanceDest = 0;
    } else {
      // Normal transaction patterns
      if (type === 'CASH_IN') {
        amount = Number((10 + Math.random() * 5000).toFixed(2));
        oldbalanceOrg = Number((Math.random() * 20000).toFixed(2));
        newbalanceOrig = Number((oldbalanceOrg + amount).toFixed(2));
        oldbalanceDest = Number((Math.random() * 20000).toFixed(2));
        newbalanceDest = Math.max(0, Number((oldbalanceDest - amount).toFixed(2)));
      } else if (type === 'TRANSFER') {
        amount = Number((10 + Math.random() * 2000).toFixed(2));
        oldbalanceOrg = Number((amount + Math.random() * 10000).toFixed(2));
        newbalanceOrig = Number((oldbalanceOrg - amount).toFixed(2));
        oldbalanceDest = Number((Math.random() * 20000).toFixed(2));
        newbalanceDest = Number((oldbalanceDest + amount).toFixed(2));
      } else if (type === 'CASH_OUT') {
        amount = Number((10 + Math.random() * 3000).toFixed(2));
        oldbalanceOrg = Number((amount + Math.random() * 10000).toFixed(2));
        newbalanceOrig = Number((oldbalanceOrg - amount).toFixed(2));
        oldbalanceDest = Number((Math.random() * 20000).toFixed(2));
        newbalanceDest = Number((oldbalanceDest + amount).toFixed(2));
      } else if (type === 'PAYMENT') {
        amount = Number((5 + Math.random() * 500).toFixed(2));
        oldbalanceOrg = Number((amount + Math.random() * 5000).toFixed(2));
        newbalanceOrig = Number((oldbalanceOrg - amount).toFixed(2));
        oldbalanceDest = 0;
        newbalanceDest = 0;
      } else if (type === 'DEBIT') {
        amount = Number((5 + Math.random() * 200).toFixed(2));
        oldbalanceOrg = Number((amount + Math.random() * 5000).toFixed(2));
        newbalanceOrig = Number((oldbalanceOrg - amount).toFixed(2));
        oldbalanceDest = 0;
        newbalanceDest = 0;
      }
    }

    transactions.push({
      step: 1 + Math.floor(Math.random() * 744),
      type,
      amount,
      oldbalanceOrg,
      newbalanceOrig,
      oldbalanceDest,
      newbalanceDest,
    });
  }

  return transactions;
}

export class StressTestService {
  constructor() {
    this.currentSession = {
      status: 'idle',
      rate: 0,
      duration: 0,
      totalTransactions: 0,
      sentTransactions: 0,
      successCount: 0,
      fraudCount: 0,
      errorCount: 0,
      avgLatencyMs: 0,
      latencySum: 0,
      startTime: null,
      endTime: null,
    };
    this.activeIntervalId = null;
  }

  startSimulation({ rate, duration, customData }) {
    if (this.currentSession.status === 'running') {
      throw new Error('Simulation is already running.');
    }

    const totalTransactions = rate * duration;
    const transactions = customData && customData.length > 0
      ? customData
      : generateDynamicTransactions(totalTransactions);

    this.currentSession = {
      status: 'running',
      rate,
      duration,
      totalTransactions: transactions.length,
      sentTransactions: 0,
      successCount: 0,
      fraudCount: 0,
      errorCount: 0,
      errorBreakdown: {}, // e.g. { "504 Gateway Timeout": 10, "Connection Reset (ECONNRESET)": 2 }
      avgLatencyMs: 0,
      latencySum: 0,
      startTime: Date.now(),
      endTime: null,
      recentTransactions: [], // In-memory cache of transaction execution logs
    };

    // Run the async dispatch loop in the background
    this.runSimulationLoop(transactions);

    return this.currentSession;
  }

  async runSimulationLoop(transactions) {
    const port = env.PORT || 5000;
    const url = `http://localhost:${port}/api/v1/stress-test/evaluate`;
    const rate = this.currentSession.rate;
    const intervalMs = 100; // Tick every 100ms
    const batchSize = Math.ceil((rate * intervalMs) / 1000);

    const STATUS_TEXTS = {
      429: '429 Too Many Requests',
      500: '500 Internal Error',
      502: '502 Bad Gateway',
      503: '503 Service Unavailable',
      504: '504 Gateway Timeout',
    };

    const CODE_TEXTS = {
      'ECONNRESET': 'Connection Reset (ECONNRESET)',
      'ETIMEDOUT': 'Connection Timeout (ETIMEDOUT)',
      'ECONNREFUSED': 'Connection Refused (ECONNREFUSED)',
      'ENOTFOUND': 'Host Not Found (ENOTFOUND)',
    };

    let index = 0;

    logger.info(`🔥 Starting Stress Test Simulation: ${rate} tx/sec for ${this.currentSession.duration}s. Total: ${this.currentSession.totalTransactions}`);

    this.activeIntervalId = setInterval(() => {
      if (this.currentSession.status !== 'running') {
        clearInterval(this.activeIntervalId);
        this.activeIntervalId = null;
        return;
      }

      if (index >= transactions.length) {
        clearInterval(this.activeIntervalId);
        this.activeIntervalId = null;
        this.currentSession.status = 'completed';
        this.currentSession.endTime = Date.now();
        logger.info(`✅ Stress Test Simulation Completed successfully. Stats:`, this.currentSession);
        return;
      }

      const batch = [];
      for (let i = 0; i < batchSize && index < transactions.length; i++) {
        batch.push(transactions[index]);
        index++;
      }

      this.currentSession.sentTransactions += batch.length;

      // Dispatch batch concurrently
      batch.forEach(async (tx) => {
        const start = Date.now();
        let status = 'ERROR';
        let decision = 'UNKNOWN';
        let fraudProbability = 0;
        let reference = `STR-GEN-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;

        try {
          const response = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(tx),
          });

          const latency = Date.now() - start;
          this.currentSession.latencySum += latency;

          if (response.status === 200 || response.status === 201 || response.status === 202) {
            const data = await response.json();
            status = data.data?.status || 'SUCCESS';
            decision = data.data?.decision || 'APPROVE';
            fraudProbability = Number(data.data?.fraudProbability) || 0;
            reference = data.data?.reference || reference;

            if (response.status === 202) {
              // In Kafka mode, we immediately accept the transaction
              this.currentSession.successCount++;
            } else {
              // Check prediction result from payload
              if (data.success && decision === 'REJECT') {
                this.currentSession.fraudCount++;
              } else {
                this.currentSession.successCount++;
              }
            }

            // Push record into recentTransactions array (limit to 50 items to keep payload lightweight)
            const loggedTx = {
              reference,
              type: tx.type,
              amount: Number(tx.amount),
              oldbalanceOrg: Number(tx.oldbalanceOrg),
              newbalanceOrig: Number(tx.newbalanceOrig),
              status,
              decision,
              fraudProbability,
              latencyMs: latency,
              timestamp: new Date().toISOString(),
            };

            this.currentSession.recentTransactions.unshift(loggedTx);
            if (this.currentSession.recentTransactions.length > 50) {
              this.currentSession.recentTransactions.pop();
            }

          } else {
            this.currentSession.errorCount++;
            const errorLabel = STATUS_TEXTS[response.status] || `${response.status} HTTP Error`;
            this.currentSession.errorBreakdown[errorLabel] = (this.currentSession.errorBreakdown[errorLabel] || 0) + 1;

            const errorTx = {
              reference,
              type: tx.type,
              amount: Number(tx.amount),
              status: 'ERROR',
              decision: 'ERROR',
              fraudProbability: 0,
              latencyMs: latency,
              timestamp: new Date().toISOString(),
              errorType: errorLabel,
            };

            this.currentSession.recentTransactions.unshift(errorTx);
            if (this.currentSession.recentTransactions.length > 50) {
              this.currentSession.recentTransactions.pop();
            }
          }

        } catch (err) {
          this.currentSession.errorCount++;
          const errCode = err.code || 'UNKNOWN_ERROR';
          const errorLabel = CODE_TEXTS[errCode] || `System Error (${errCode})`;
          this.currentSession.errorBreakdown[errorLabel] = (this.currentSession.errorBreakdown[errorLabel] || 0) + 1;
          
          // Log connection/system errors
          const errorTx = {
            reference,
            type: tx.type,
            amount: Number(tx.amount),
            status: 'ERROR',
            decision: 'SYSTEM_ERROR',
            fraudProbability: 0,
            latencyMs: Date.now() - start,
            timestamp: new Date().toISOString(),
            errorType: errorLabel,
          };
          this.currentSession.recentTransactions.unshift(errorTx);
          if (this.currentSession.recentTransactions.length > 50) {
            this.currentSession.recentTransactions.pop();
          }
        }

        // Running average latency calculation
        const totalProcessed = this.currentSession.successCount + this.currentSession.fraudCount + this.currentSession.errorCount;
        if (totalProcessed > 0) {
          this.currentSession.avgLatencyMs = Math.round(this.currentSession.latencySum / totalProcessed);
        }
      });
    }, intervalMs);
  }

  stopSimulation() {
    if (this.currentSession.status === 'running') {
      if (this.activeIntervalId) {
        clearInterval(this.activeIntervalId);
        this.activeIntervalId = null;
      }
      this.currentSession.status = 'completed';
      this.currentSession.endTime = Date.now();
      logger.info('⏹️ Stress Test Simulation stopped by user.');
    }
    return this.currentSession;
  }

  getSimulationStatus() {
    // If the simulation has run beyond its target duration, auto-complete it just in case
    if (
      this.currentSession.status === 'running' &&
      this.currentSession.startTime &&
      Date.now() - this.currentSession.startTime > (this.currentSession.duration + 5) * 1000 &&
      !this.activeIntervalId
    ) {
      this.currentSession.status = 'completed';
      this.currentSession.endTime = Date.now();
    }
    return this.currentSession;
  }
}

export const stressTestService = new StressTestService();
