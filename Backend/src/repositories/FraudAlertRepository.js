import db from '../config/db.js';
import { fraudAlerts } from '../db/schema.js';

export class FraudAlertRepository {
  async createAlert(alertData, tx = db) {
    const [alert] = await tx
      .insert(fraudAlerts)
      .values({
        predictionLogId: alertData.predictionLogId,
        accountId: alertData.accountId,
        severity: alertData.severity,
        reason: alertData.reason,
        status: alertData.status || 'OPEN',
      })
      .returning();
    return alert;
  }
}

export const fraudAlertRepository = new FraudAlertRepository();
