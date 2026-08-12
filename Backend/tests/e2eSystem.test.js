import test from 'node:test';
import assert from 'node:assert/strict';
import { pythonMLBridge } from '../src/services/PythonMLBridge.js';
import { fraudDetectionService } from '../src/services/FraudDetectionService.js';
import { riskDecisionEngine } from '../src/services/RiskDecisionEngine.js';
import { transactionService } from '../src/services/TransactionService.js';
import { FeatureEngine } from '../src/utils/featureEngine.js';

test('E2E Banking System - Module Verification & Component Flow', async (t) => {
  // 1. Start Python ML Bridge Daemon
  await pythonMLBridge.start();
  assert.equal(pythonMLBridge.isHealthy(), true);

  await t.test('1. Python ML Bridge Real-Time Inference', async () => {
    const senderAccount = { currentBalance: '15000.00' };
    const receiverAccount = { currentBalance: '200.00' };

    const assessment = await fraudDetectionService.evaluateRisk({
      senderAccount,
      receiverAccount,
      type: 'TRANSFER',
      amount: 1000,
    });

    assert.ok(assessment.requestId);
    assert.equal(typeof assessment.prediction, 'number');
    assert.equal(typeof assessment.fraudProbability, 'number');
    assert.ok(['APPROVE', 'REVIEW', 'REJECT'].includes(assessment.decision));
    assert.equal(assessment.featureVector.length, 11);
  });

  await t.test('2. Risk Decision Engine Threshold Rules', async () => {
    const approve = riskDecisionEngine.evaluate(0.10);
    assert.equal(approve.decision, 'APPROVE');
    assert.equal(approve.severity, 'LOW');
    assert.equal(approve.manualReview, false);

    const review = riskDecisionEngine.evaluate(0.45);
    assert.equal(review.decision, 'REVIEW');
    assert.equal(review.severity, 'HIGH');
    assert.equal(review.manualReview, true);

    const reject = riskDecisionEngine.evaluate(0.85);
    assert.equal(reject.decision, 'REJECT');
    assert.equal(reject.severity, 'CRITICAL');
    assert.equal(reject.manualReview, false);
  });

  await t.test('3. Feature Engine Preprocessing Alignment', async () => {
    const sender = { currentBalance: '5000.00' };
    const receiver = { currentBalance: '1000.00' };

    const vectorData = FeatureEngine.buildFeatureVector({
      senderAccount: sender,
      receiverAccount: receiver,
      type: 'TRANSFER',
      amount: 1500,
    });

    assert.equal(vectorData.rawFeatures.oldbalanceOrg, 5000);
    assert.equal(vectorData.rawFeatures.newbalanceOrig, 3500);
    assert.equal(vectorData.rawFeatures.oldbalanceDest, 1000);
    assert.equal(vectorData.rawFeatures.newbalanceDest, 2500);
    assert.equal(vectorData.engineeredFeatures.sender_balance_change, 1500);
    assert.equal(vectorData.engineeredFeatures.receiver_balance_change, 1500);
    assert.equal(vectorData.encodedTypes.type_TRANSFER, 1);
  });

  await t.test('4. Banking Transaction Reference Generation', async () => {
    const ref1 = transactionService.generateReference();
    const ref2 = transactionService.generateReference();

    assert.ok(ref1.startsWith('TXN-'));
    assert.ok(ref2.startsWith('TXN-'));
    assert.notEqual(ref1, ref2);
  });

  // Graceful Teardown
  pythonMLBridge.shutdown();
});
