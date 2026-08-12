import fs from 'fs';
import path from 'path';
import { logger } from '../config/logger.js';

export class RiskDecisionEngine {
  constructor(thresholdPath) {
    const resolvedPath = thresholdPath || path.resolve(process.cwd(), '../Ml/threshold.json');
    this.approveThreshold = 0.30;
    this.rejectThreshold = 0.70;

    this._loadThresholds(resolvedPath);
  }

  _loadThresholds(thresholdPath) {
    try {
      if (fs.existsSync(thresholdPath)) {
        const content = fs.readFileSync(thresholdPath, 'utf8');
        const config = JSON.parse(content);
        if (config.approveThreshold !== undefined) {
          this.approveThreshold = Number(config.approveThreshold);
        }
        if (config.rejectThreshold !== undefined) {
          this.rejectThreshold = Number(config.rejectThreshold);
        }
        logger.info('⚖️ Risk Decision Engine loaded thresholds:', {
          approveThreshold: this.approveThreshold,
          rejectThreshold: this.rejectThreshold,
        });
      } else {
        logger.warn(`⚠️ threshold.json not found at ${thresholdPath}. Using defaults (Approve < 0.30, Reject >= 0.70).`);
      }
    } catch (err) {
      logger.error('❌ Failed to load threshold.json:', { error: err.message });
    }
  }

  /**
   * Evaluates ML fraud probability against configured risk thresholds.
   *
   * @param {number} fraudProbability - ML model fraud probability (0.0000 - 1.0000)
   * @returns {Object} Evaluation result containing decision, severity, and action
   */
  evaluate(fraudProbability) {
    const prob = Number(fraudProbability);

    if (isNaN(prob)) {
      throw new Error('Invalid fraud probability value passed to RiskDecisionEngine');
    }

    if (prob < this.approveThreshold) {
      return {
        decision: 'APPROVE',
        prediction: 0,
        severity: 'LOW',
        reason: 'Low ML risk score. Automatic approval.',
        manualReview: false,
      };
    } else if (prob >= this.rejectThreshold) {
      return {
        decision: 'REJECT',
        prediction: 1,
        severity: 'CRITICAL',
        reason: `High ML Fraud Risk Score (${(prob * 100).toFixed(2)}%). Transaction blocked.`,
        manualReview: false,
      };
    } else {
      return {
        decision: 'REVIEW',
        prediction: 1,
        severity: 'HIGH',
        reason: `Medium ML Fraud Risk Score (${(prob * 100).toFixed(2)}%). Flagged for Compliance Review.`,
        manualReview: true,
      };
    }
  }
}

export const riskDecisionEngine = new RiskDecisionEngine();
