import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import { PythonMLBridge } from '../src/services/PythonMLBridge.js';
import { FraudDetectionService } from '../src/services/FraudDetectionService.js';

test('PythonMLBridge & FraudDetectionService - Real-time Inference', async () => {
  const pythonPath = process.env.PYTHON_PATH || 'python';
  const scriptPath = path.resolve('../python/predict.py');

  const bridge = new PythonMLBridge({
    pythonPath,
    scriptPath,
    defaultTimeoutMs: 5000,
  });

  try {
    // 1. Start Python IPC Process
    await bridge.start();
    assert.equal(bridge.isHealthy(), true);

    // 2. Test FraudDetectionService Evaluation
    const fraudService = new FraudDetectionService(bridge);
    const senderAccount = { currentBalance: '10000.00' };
    const receiverAccount = { currentBalance: '500.00' };

    const result = await fraudService.evaluateRisk({
      senderAccount,
      receiverAccount,
      type: 'TRANSFER',
      amount: 2500,
    });

    // 3. Verify Response Payload Structure
    assert.ok(result.requestId);
    assert.equal(typeof result.prediction, 'number');
    assert.equal(typeof result.fraudProbability, 'number');
    assert.ok(['APPROVE', 'REVIEW', 'REJECT'].includes(result.decision));
    assert.ok(result.predictionLatencyMs >= 0);
    assert.equal(result.featureVector.length, 11);
  } finally {
    bridge.shutdown();
  }
});
