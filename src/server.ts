import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import { config } from './config';
import { initializeDatabase } from './models/database';
import { QueueService } from './services/queue.service';
import { orderRoutes } from './routes/order.routes';
import { websocketRoutes } from './routes/websocket.routes';

const fastify = Fastify({
  logger: {
    level: config.server.env === 'development' ? 'info' : 'error'
  }
});

// Global queue service instance
let queueService: QueueService;

/**
 * Initialize server
 */
async function start() {
  try {
    console.log('🚀 Starting Solana Order Execution Engine...');

    // Initialize database
    await initializeDatabase();

    // Initialize queue service
    queueService = new QueueService();
    console.log('✅ Queue service initialized');

    // Register WebSocket plugin
    await fastify.register(websocket);
    console.log('✅ WebSocket plugin registered');

    // Register routes
    await fastify.register(async (instance) => {
      await orderRoutes(instance, queueService);
      await websocketRoutes(instance, queueService);
    });
    console.log('✅ Routes registered');

    // Health check endpoint
    fastify.get('/health', async () => {
      const stats = await queueService.getStats();
      return {
        status: 'healthy',
        timestamp: new Date(),
        queue: stats,
        config: {
          maxConcurrent: config.queue.maxConcurrent,
          mockExecution: config.dex.mockExecution
        }
      };
    });

    // Start server
    await fastify.listen({
      port: config.server.port,
      host: '0.0.0.0'
    });

    console.log('');
    console.log('✅ Server running successfully!');
    console.log(`📡 HTTP: http://localhost:${config.server.port}`);
    console.log(`🔌 WebSocket: ws://localhost:${config.server.port}/ws/orders/:orderId`);
    console.log('');
    console.log('📚 Available endpoints:');
    console.log(`   POST   /api/orders/execute    - Submit order`);
    console.log(`   GET    /api/orders/:orderId   - Get order status`);
    console.log(`   GET    /api/queue/stats       - Get queue statistics`);
    console.log(`   GET    /health                - Health check`);
    console.log(`   WS     /ws/orders/:orderId    - Real-time updates`);
    console.log('');

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

/**
 * Graceful shutdown
 */
async function shutdown() {
  console.log('\n🛑 Shutting down gracefully...');

  try {
    if (queueService) {
      await queueService.close();
    }
    await fastify.close();
    console.log('✅ Shutdown complete');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during shutdown:', error);
    process.exit(1);
  }
}

// Handle shutdown signals
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Start server
start();