import { spawn } from 'child_process';
import readline from 'readline';
import path from 'path';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
  InferenceTimeoutError,
  PythonProcessCrashError,
  ModelLoadError,
  InvalidFeatureError,
} from '../utils/errors.js';

export class PythonMLBridge {
  constructor(options = {}) {
    this.pythonPath = options.pythonPath || env.PYTHON_PATH || 'python';
    this.scriptPath = options.scriptPath || path.resolve(process.cwd(), '../python/predict.py');
    this.defaultTimeoutMs = options.defaultTimeoutMs || 3000;
    this.maxRestarts = options.maxRestarts || 5;

    this.pythonProcess = null;
    this.pendingRequests = new Map();
    this.restartCount = 0;
    this.isReady = false;
    this.isShuttingDown = false;

    // Graceful Process Exit Hooks
    process.on('exit', () => this.shutdown());
    process.on('SIGINT', () => this.shutdown());
    process.on('SIGTERM', () => this.shutdown());
  }

  /**
   * Initializes and spawns the persistent Python predict.py process.
   */
  async start() {
    if (this.pythonProcess && !this.pythonProcess.killed) {
      return;
    }

    return new Promise((resolve, reject) => {
      logger.info('🐍 Spawning persistent Python ML process...', {
        pythonPath: this.pythonPath,
        scriptPath: this.scriptPath,
      });

      this.pythonProcess = spawn(this.pythonPath, [this.scriptPath], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          PYTHONUNBUFFERED: '1',
          MODEL_PATH: env.MODEL_PATH,
        },
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let startupTimeout = setTimeout(() => {
        if (!this.isReady) {
          logger.error('❌ Python ML process startup timed out after 25s');
          this.shutdown();
          reject(new ModelLoadError('Python ML process startup timed out'));
        }
      }, 25000);

      // Stdout Stream Reader (Line-delimited JSON)
      const rlStdout = readline.createInterface({
        input: this.pythonProcess.stdout,
        crlfDelay: Infinity,
      });

      rlStdout.on('line', (line) => this._handleStdoutLine(line));

      // Stderr Stream Reader (Diagnostics & Ready Signal)
      const rlStderr = readline.createInterface({
        input: this.pythonProcess.stderr,
        crlfDelay: Infinity,
      });

      rlStderr.on('line', (line) => {
        logger.debug(`[PYTHON STDERR] ${line}`);

        if (line.includes('[PYTHON ML READY]')) {
          this.isReady = true;
          this.restartCount = 0;
          clearTimeout(startupTimeout);
          logger.info('✅ Python ML process ready for real-time inference requests.');
          resolve();
        }
      });

      // Handle Process Crash / Exit
      this.pythonProcess.on('exit', (code, signal) => {
        clearTimeout(startupTimeout);
        this.isReady = false;
        logger.warn(`⚠️ Python ML process exited with code ${code}, signal ${signal}`);
        this._handleProcessExit(code, signal);
      });

      this.pythonProcess.on('error', (err) => {
        clearTimeout(startupTimeout);
        this.isReady = false;
        logger.error('❌ Failed to spawn Python ML process:', { error: err.message });
        reject(new ModelLoadError(`Failed to spawn Python process: ${err.message}`));
      });
    });
  }

  /**
   * Helper to wait for Python daemon ready signal or auto-start if killed.
   */
  async _waitForReady(maxWaitMs = 15000) {
    if (this.isReady) return true;

    if (!this.pythonProcess || this.pythonProcess.killed) {
      try {
        await this.start();
      } catch (err) {
        logger.error('Failed auto-start in _waitForReady:', { error: err.message });
      }
      return this.isReady;
    }

    const startTime = Date.now();
    while (!this.isReady && Date.now() - startTime < maxWaitMs) {
      await new Promise((r) => setTimeout(r, 200));
    }

    return this.isReady;
  }

  /**
   * Sends a prediction request to Python predict.py daemon over stdin.
   * Correlates response asynchronously using requestId.
   */
  async predict(requestId, features, timeoutMs = this.defaultTimeoutMs) {
    if (!this.isReady) {
      const ready = await this._waitForReady(15000);
      if (!ready) {
        throw new PythonProcessCrashError('Python ML service is currently offline or initializing');
      }
    }

    return new Promise((resolve, reject) => {
      const startTime = Date.now();

      const timeoutTimer = setTimeout(() => {
        if (this.pendingRequests.has(requestId)) {
          this.pendingRequests.delete(requestId);
          const queueWaitMs = Date.now() - startTime;
          logger.error(`⏳ ML Inference Request Timed Out (${timeoutMs}ms)`, { requestId, queueWaitMs });
          reject(new InferenceTimeoutError(`ML Inference timed out after ${timeoutMs}ms`));
        }
      }, timeoutMs);

      // Save Request in Map
      this.pendingRequests.set(requestId, {
        resolve,
        reject,
        timeoutTimer,
        startTime,
      });

      const payload = JSON.stringify({
        requestId,
        features,
      }) + '\n';

      try {
        this.pythonProcess.stdin.write(payload, (err) => {
          if (err) {
            clearTimeout(timeoutTimer);
            this.pendingRequests.delete(requestId);
            reject(new PythonProcessCrashError(`Failed to write to Python stdin: ${err.message}`));
          }
        });
      } catch (err) {
        clearTimeout(timeoutTimer);
        this.pendingRequests.delete(requestId);
        reject(new PythonProcessCrashError(`Stdin write error: ${err.message}`));
      }
    });
  }

  /**
   * Internal Handler for Stdout JSON response lines.
   */
  _handleStdoutLine(line) {
    if (!line || !line.trim()) return;

    try {
      const response = JSON.parse(line);
      const { requestId, error, prediction, fraud_probability, decision, latency_ms } = response;

      if (!requestId || !this.pendingRequests.has(requestId)) {
        logger.warn('Received response for unknown or timed out requestId:', { requestId });
        return;
      }

      const pending = this.pendingRequests.get(requestId);
      this.pendingRequests.delete(requestId);
      clearTimeout(pending.timeoutTimer);

      const ipcTotalLatencyMs = Date.now() - pending.startTime;

      if (error) {
        pending.reject(new InvalidFeatureError(`Python Inference Failure: ${error}`));
      } else {
        pending.resolve({
          requestId,
          prediction,
          fraud_probability,
          decision,
          python_latency_ms: latency_ms,
          total_ipc_latency_ms: ipcTotalLatencyMs,
        });
      }
    } catch (err) {
      logger.error('Failed to parse stdout JSON line from Python ML process:', { line, error: err.message });
    }
  }

  /**
   * Internal Handler for Process Exit and Crash Recovery.
   */
  _handleProcessExit(code, signal) {
    // Reject all pending requests
    const crashError = new PythonProcessCrashError(`Python process exited abruptly (code: ${code}, signal: ${signal})`);
    for (const [reqId, pending] of this.pendingRequests.entries()) {
      clearTimeout(pending.timeoutTimer);
      pending.reject(crashError);
    }
    this.pendingRequests.clear();

    // Auto-restart if not intentionally shutting down
    if (!this.isShuttingDown) {
      if (this.restartCount < this.maxRestarts) {
        this.restartCount++;
        logger.warn(`🔄 Attempting auto-restart of Python ML process (Attempt ${this.restartCount}/${this.maxRestarts})...`);
        setTimeout(() => {
          this.start().catch((err) => {
            logger.error('Failed to restart Python ML process:', { error: err.message });
          });
        }, 1000);
      } else {
        logger.error(`💥 Exceeded maximum Python ML process restarts (${this.maxRestarts}). Service permanently down.`);
      }
    }
  }

  /**
   * Health Check indicator.
   */
  isHealthy() {
    return Boolean(
      this.isReady &&
      this.pythonProcess &&
      !this.pythonProcess.killed &&
      this.pythonProcess.exitCode === null
    );
  }

  /**
   * Graceful Shutdown of child process.
   */
  shutdown() {
    this.isShuttingDown = true;
    this.isReady = false;

    if (this.pythonProcess && !this.pythonProcess.killed) {
      logger.info('🛑 Shutting down Python ML child process gracefully...');
      try {
        this.pythonProcess.stdin.end();
        this.pythonProcess.kill('SIGTERM');
      } catch (err) {
        logger.error('Error terminating Python process:', { error: err.message });
      }
      this.pythonProcess = null;
    }
  }
}

export const pythonMLBridge = new PythonMLBridge();
