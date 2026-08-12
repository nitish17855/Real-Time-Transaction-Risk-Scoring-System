import app from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { pythonMLBridge } from './services/PythonMLBridge.js';
import { kafkaService } from './services/KafkaService.js';

const server = app.listen(env.PORT, async () => {
  logger.info(`🚀 Banking Backend Server running on port ${env.PORT} in ${env.NODE_ENV} mode`);

  try {
    await pythonMLBridge.start();
  } catch (err) {
    logger.error('Failed to initialize Python ML process on server startup:', { error: err.message });
  }

  if (env.USE_KAFKA === 'true') {
    try {
      await kafkaService.initialize();
    } catch (err) {
      logger.error('Failed to initialize Kafka on server startup:', { error: err.message });
    }
  }
});


process.on('unhandledRejection', (err) => {
  logger.error('❌ Unhandled Rejection:', { error: err.message, stack: err.stack });
});

process.on('uncaughtException', (err) => {
  logger.error('❌ Uncaught Exception:', { error: err.message, stack: err.stack });
  process.exit(1);
});

export default server;
