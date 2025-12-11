// Load environment variables from .env file
import dotenv from 'dotenv';
dotenv.config();

import { initDb, closeDb } from './db.js';
import { initL1Provider } from './l1.js';
import { initDAFetcher, stopDAFetcher } from './daFetcher.js';
import { startPoller, stopPoller } from './poller.js';
import { startScheduler, stopScheduler } from './scheduler.js';
import app from './api.js';
import { streamManager } from './stream.js';

// Load environment configuration
const PORT = parseInt(process.env.PORT || '3000');

/**
 * Main application entry point
 */
async function main() {
  console.log('Starting DABeacon...');

  try {
    // Initialize database
    console.log('Initializing database...');
    initDb();

    // Initialize L1 provider
    console.log('Initializing L1 provider...');
    initL1Provider();

    // Initialize DA fetcher
    const concurrency = parseInt(process.env.DA_FETCH_CONCURRENCY || '50');
    console.log(`Initializing DA fetcher with concurrency ${concurrency}...`);
    initDAFetcher(concurrency);

    // Start poller in background
    console.log('Starting poller...');
    startPoller();

    // Start background job scheduler
    console.log('Starting background job scheduler...');
    startScheduler();

    // Start API server
    const server = app.listen(PORT, () => {
      console.log(`API server listening on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/health`);
    });

    // Initialize WebSocket Stream
    console.log('Initializing WebSocket stream...');
    streamManager.init(server);

    // Graceful shutdown handlers
    const shutdown = async (signal: string) => {
      console.log(`\nReceived ${signal}, shutting down gracefully...`);

      // Stop accepting new requests
      server.close(() => {
        console.log('HTTP server closed');
      });

      // Stop poller
      await stopPoller();

      // Stop scheduler
      stopScheduler();

      // Stop DA fetcher
      stopDAFetcher();

      // Close database connections
      await closeDb();

      console.log('Shutdown complete');
      process.exit(0);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    console.log('DABeacon started successfully');
  } catch (error) {
    console.error('Failed to start DABeacon:', error);
    process.exit(1);
  }
}

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Start application
main();
