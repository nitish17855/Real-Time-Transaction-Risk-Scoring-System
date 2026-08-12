import { EXPECTED_FEATURES } from './modelValidator.js';

export class FeatureEngine {
  /**
   * Pure feature engineering function reproducing training notebook preprocessing.
   * Does NOT execute SQL.
   *
   * @param {Object} params
   * @param {Object|null} params.senderAccount - Sender database account object
   * @param {Object|null} params.receiverAccount - Receiver database account object
   * @param {string} params.type - Transaction type ('CASH_IN', 'CASH_OUT', 'PAYMENT', 'TRANSFER', 'DEBIT')
   * @param {number} params.amount - Numeric transaction amount
   * @param {string[]} [featureOrder] - Ordered feature list (from model metadata)
   */
  static buildFeatureVector(
    { senderAccount, receiverAccount, type, amount },
    featureOrder = EXPECTED_FEATURES
  ) {
    const numericAmount = Number(amount);

    // 1. Raw Balance Calculations
    const oldbalanceOrg = senderAccount ? Number(senderAccount.currentBalance) : 0;
    let newbalanceOrig = oldbalanceOrg;

    if (type === 'CASH_IN') {
      newbalanceOrig = oldbalanceOrg + numericAmount;
    } else {
      newbalanceOrig = Math.max(0, oldbalanceOrg - numericAmount);
    }

    const oldbalanceDest = receiverAccount ? Number(receiverAccount.currentBalance) : 0;
    let newbalanceDest = oldbalanceDest;

    if (type === 'TRANSFER') {
      newbalanceDest = oldbalanceDest + numericAmount;
    } else if (type === 'CASH_IN') {
      newbalanceDest = Math.max(0, oldbalanceDest - numericAmount);
    }

    // 2. Engineered Features (Exact training notebook formulas)
    // sender_balance_change = oldbalanceOrg - newbalanceOrig (Amount deducted from sender)
    // receiver_balance_change = newbalanceDest - oldbalanceDest (Amount added to receiver)
    const sender_balance_change = oldbalanceOrg - newbalanceOrig;
    const receiver_balance_change = newbalanceDest - oldbalanceDest;

    // 3. Transaction Type One-Hot Encoding (drop='first', CASH_IN is baseline)
    const type_CASH_OUT = type === 'CASH_OUT' ? 1 : 0;
    const type_DEBIT = type === 'DEBIT' ? 1 : 0;
    const type_PAYMENT = type === 'PAYMENT' ? 1 : 0;
    const type_TRANSFER = type === 'TRANSFER' ? 1 : 0;

    // Feature key-value dictionary
    const featureMap = {
      amount: numericAmount,
      oldbalanceOrg,
      newbalanceOrig,
      oldbalanceDest,
      newbalanceDest,
      sender_balance_change,
      receiver_balance_change,
      type_CASH_OUT,
      type_DEBIT,
      type_PAYMENT,
      type_TRANSFER,
    };

    // 4. Construct Feature Vector in exact model feature order
    const featureVector = featureOrder.map((featureName) => {
      if (!(featureName in featureMap)) {
        throw new Error(`❌ FEATURE MAP MISSING: Feature '${featureName}' required by model is not present in featureMap`);
      }
      return featureMap[featureName];
    });

    return {
      rawFeatures: {
        amount: numericAmount,
        oldbalanceOrg,
        newbalanceOrig,
        oldbalanceDest,
        newbalanceDest,
      },
      engineeredFeatures: {
        sender_balance_change,
        receiver_balance_change,
      },
      encodedTypes: {
        type_CASH_OUT,
        type_DEBIT,
        type_PAYMENT,
        type_TRANSFER,
      },
      featureMap,
      featureNames: featureOrder,
      featureVector,
    };
  }
}
