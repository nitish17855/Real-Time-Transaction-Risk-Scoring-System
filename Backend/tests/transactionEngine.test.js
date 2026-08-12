import test from 'node:test';
import assert from 'node:assert/strict';
import { RiskDecisionEngine } from '../src/services/RiskDecisionEngine.js';
import { TransactionService } from '../src/services/TransactionService.js';

test('RiskDecisionEngine - Decision Threshold Mapping', () => {
  const engine = new RiskDecisionEngine();

  // 1. APPROVE threshold (< 0.30)
  const lowRisk = engine.evaluate(0.042);
  assert.equal(lowRisk.decision, 'APPROVE');
  assert.equal(lowRisk.prediction, 0);
  assert.equal(lowRisk.severity, 'LOW');
  assert.equal(lowRisk.manualReview, false);

  // 2. REVIEW threshold (0.30 - 0.70)
  const mediumRisk = engine.evaluate(0.55);
  assert.equal(mediumRisk.decision, 'REVIEW');
  assert.equal(mediumRisk.prediction, 1);
  assert.equal(mediumRisk.severity, 'HIGH');
  assert.equal(mediumRisk.manualReview, true);

  // 3. REJECT threshold (>= 0.70)
  const highRisk = engine.evaluate(0.92);
  assert.equal(highRisk.decision, 'REJECT');
  assert.equal(highRisk.prediction, 1);
  assert.equal(highRisk.severity, 'CRITICAL');
  assert.equal(highRisk.manualReview, false);
});

test('TransactionService - Unique Banking Reference Format', () => {
  const service = new TransactionService();
  const ref1 = service.generateReference();
  const ref2 = service.generateReference();

  assert.ok(ref1.startsWith('TXN-'));
  assert.ok(ref2.startsWith('TXN-'));
  assert.notEqual(ref1, ref2);
  assert.equal(ref1.length, 21); // e.g. TXN-20260801-7F8A2B9C
});
