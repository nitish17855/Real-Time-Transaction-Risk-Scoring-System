import fs from 'fs';
import path from 'path';
import { logger } from '../config/logger.js';

export const EXPECTED_FEATURE_ENGINEERING_VERSION = 'v1';

export const EXPECTED_FEATURES = [
  'amount',
  'oldbalanceOrg',
  'newbalanceOrig',
  'oldbalanceDest',
  'newbalanceDest',
  'sender_balance_change',
  'receiver_balance_change',
  'type_CASH_OUT',
  'type_DEBIT',
  'type_PAYMENT',
  'type_TRANSFER',
];

export function validateModelMetadata(metadataPath) {
  const resolvedPath = path.resolve(metadataPath);

  if (!fs.existsSync(resolvedPath)) {
    const errorMsg = `❌ MODEL METADATA MISSING: Metadata file not found at ${resolvedPath}`;
    logger.error(errorMsg);
    throw new Error(errorMsg);
  }

  let metadata;
  try {
    const content = fs.readFileSync(resolvedPath, 'utf8');
    metadata = JSON.parse(content);
  } catch (err) {
    const errorMsg = `❌ CORRUPTED MODEL METADATA: Unable to parse metadata at ${resolvedPath}: ${err.message}`;
    logger.error(errorMsg);
    throw new Error(errorMsg);
  }

  logger.info('🔍 Validating ML Model Metadata compatibility...', {
    version: metadata.modelVersion,
    featureEngineeringVersion: metadata.featureEngineeringVersion,
    featureCount: metadata.features?.length,
  });

  // 1. Feature Engineering Version Check
  if (metadata.featureEngineeringVersion !== EXPECTED_FEATURE_ENGINEERING_VERSION) {
    const errorMsg = `❌ FEATURE PIPELINE VERSION MISMATCH: Backend expects '${EXPECTED_FEATURE_ENGINEERING_VERSION}', but model metadata specifies '${metadata.featureEngineeringVersion}'`;
    logger.error(errorMsg);
    throw new Error(errorMsg);
  }

  // 2. Feature Count Check
  if (!Array.isArray(metadata.features) || metadata.features.length !== EXPECTED_FEATURES.length) {
    const errorMsg = `❌ FEATURE COUNT MISMATCH: Expected ${EXPECTED_FEATURES.length} features, got ${metadata.features?.length}`;
    logger.error(errorMsg);
    throw new Error(errorMsg);
  }

  // 3. Feature Name & Order Check
  for (let i = 0; i < EXPECTED_FEATURES.length; i++) {
    if (metadata.features[i] !== EXPECTED_FEATURES[i]) {
      const errorMsg = `❌ FEATURE ORDER/NAME MISMATCH at index ${i}: Expected '${EXPECTED_FEATURES[i]}', got '${metadata.features[i]}'`;
      logger.error(errorMsg);
      throw new Error(errorMsg);
    }
  }

  logger.info('✅ ML Model Metadata validation passed. Model is fully compatible with Backend Feature Engine.');
  return metadata;
}
