import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import { validateModelMetadata } from '../src/utils/modelValidator.js';

test('ModelValidator - Validates metadata file cleanly', () => {
  const metadataPath = path.resolve('../Ml/model_metadata.json');
  const metadata = validateModelMetadata(metadataPath);

  assert.equal(metadata.modelVersion, '1.0.0');
  assert.equal(metadata.featureEngineeringVersion, 'v1');
  assert.equal(metadata.features.length, 11);
});
