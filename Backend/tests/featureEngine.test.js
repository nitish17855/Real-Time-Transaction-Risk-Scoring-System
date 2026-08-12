import test from 'node:test';
import assert from 'node:assert/strict';
import { FeatureEngine } from '../src/utils/featureEngine.js';
import { EXPECTED_FEATURES } from '../src/utils/modelValidator.js';

test('FeatureEngine - TRANSFER feature calculation', () => {
  const senderAccount = { currentBalance: '5000.00' };
  const receiverAccount = { currentBalance: '1000.00' };
  const amount = 2000;
  const type = 'TRANSFER';

  const result = FeatureEngine.buildFeatureVector({ senderAccount, receiverAccount, type, amount });

  // 1. Raw balances
  assert.equal(result.rawFeatures.amount, 2000);
  assert.equal(result.rawFeatures.oldbalanceOrg, 5000);
  assert.equal(result.rawFeatures.newbalanceOrig, 3000);
  assert.equal(result.rawFeatures.oldbalanceDest, 1000);
  assert.equal(result.rawFeatures.newbalanceDest, 3000);

  // 2. Engineered deltas (Exact training notebook sign formula)
  // sender_balance_change = oldbalanceOrg - newbalanceOrig = 5000 - 3000 = 2000
  // receiver_balance_change = newbalanceDest - oldbalanceDest = 3000 - 1000 = 2000
  assert.equal(result.engineeredFeatures.sender_balance_change, 2000);
  assert.equal(result.engineeredFeatures.receiver_balance_change, 2000);

  // 3. One-hot encoding for TRANSFER
  assert.equal(result.encodedTypes.type_TRANSFER, 1);
  assert.equal(result.encodedTypes.type_CASH_OUT, 0);
  assert.equal(result.encodedTypes.type_DEBIT, 0);
  assert.equal(result.encodedTypes.type_PAYMENT, 0);

  // 4. Feature vector order verification
  assert.deepEqual(result.featureNames, EXPECTED_FEATURES);
  assert.equal(result.featureVector.length, 11);
  assert.deepEqual(result.featureVector, [
    2000, // amount
    5000, // oldbalanceOrg
    3000, // newbalanceOrig
    1000, // oldbalanceDest
    3000, // newbalanceDest
    2000, // sender_balance_change
    2000, // receiver_balance_change
    0,    // type_CASH_OUT
    0,    // type_DEBIT
    0,    // type_PAYMENT
    1,    // type_TRANSFER
  ]);
});

test('FeatureEngine - CASH_IN baseline encoding (all zeros)', () => {
  const senderAccount = { currentBalance: '1000.00' };
  const receiverAccount = null;
  const amount = 500;
  const type = 'CASH_IN';

  const result = FeatureEngine.buildFeatureVector({ senderAccount, receiverAccount, type, amount });

  assert.equal(result.encodedTypes.type_CASH_OUT, 0);
  assert.equal(result.encodedTypes.type_DEBIT, 0);
  assert.equal(result.encodedTypes.type_PAYMENT, 0);
  assert.equal(result.encodedTypes.type_TRANSFER, 0);
});
