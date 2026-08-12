import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { z } from 'zod';
import { requestIdMiddleware } from '../src/middleware/requestIdMiddleware.js';
import { validateRequest } from '../src/middleware/validateRequest.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { AppError, ValidationError } from '../src/utils/errors.js';

test('Observability & Error Pipeline - Request ID Middleware', async () => {
  const req = { headers: {} };
  const res = {
    headers: {},
    setHeader(key, val) {
      this.headers[key] = val;
    },
  };
  let nextCalled = false;

  requestIdMiddleware(req, res, () => {
    nextCalled = true;
  });

  assert.ok(nextCalled);
  assert.ok(req.id);
  assert.ok(req.id.startsWith('req_'));
  assert.equal(res.headers['x-request-id'], req.id);
});

test('Observability & Error Pipeline - RFC 7807 Error Handler Format', async () => {
  const customError = new AppError('Sample error detail', 400, 'SAMPLE_CODE', 'Sample Title');
  const req = { id: 'req_test_123' };
  let responseStatus = 0;
  let responseData = null;

  const res = {
    status(s) {
      responseStatus = s;
      return this;
    },
    json(data) {
      responseData = data;
      return this;
    },
  };

  errorHandler(customError, req, res, () => {});

  assert.equal(responseStatus, 400);
  assert.equal(responseData.success, false);
  assert.equal(responseData.requestId, 'req_test_123');
  assert.equal(responseData.error.code, 'SAMPLE_CODE');
  assert.equal(responseData.error.title, 'Sample Title');
  assert.equal(responseData.error.detail, 'Sample error detail');
});
