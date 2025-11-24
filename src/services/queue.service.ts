import { Queue, Worker, Job } from 'bullmq';
import { config } from '../config';
import { Order, WebSocketMessage } from '../types/order.types';
import { OrderService } from './order.service';

export class QueueService {
  private queue: Queue;
  private worker: Worker;
  private orderService: OrderService;
  private wsConnections: Map<string, (message: WebSocketMessage) => void>;

  constructor() {
    this.orderService = new OrderService();
    this.wsConnections = new Map();

    // Initialize queue
    this.queue = new Queue('order-execution', {
      connection: {
        host: config.redis.host,
        port: config.redis.port
      }
    });

    // Initialize worker
    this.worker = new Worker(
      'order-execution',
      async (job: Job) => {
        return this.processJob(job);
      },
      {
        connection: {
          host: config.redis.host,
          port: config.redis.port
        },
        concurrency: config.queue.maxConcurrent,
        limiter: {
          max: 100,
          duration: 60000 // 100 orders per minute
        }
      }
    );

    this.setupWorkerListeners();
  }

  /**
   * Add order to queue
   */
  async addOrder(order: Order): Promise<void> {
    await this.queue.add(
      'execute-order',
      { order },
      {
        attempts: config.queue.maxRetries,
        backoff: {
          type: 'exponential',
          delay: config.queue.retryDelay
        },
        removeOnComplete: {
          age: 3600 // Keep completed jobs for 1 hour
        },
        removeOnFail: {
          age: 86400 // Keep failed jobs for 24 hours
        }
      }
    );

    console.log(`📥 Order ${order.id} added to queue`);
  }

  /**
   * Register WebSocket connection for order updates
   */
  registerWebSocket(orderId: string, sendUpdate: (message: WebSocketMessage) => void): void {
    this.wsConnections.set(orderId, sendUpdate);
    console.log(`🔌 WebSocket registered for order ${orderId}`);
  }

  /**
   * Unregister WebSocket connection
   */
  unregisterWebSocket(orderId: string): void {
    this.wsConnections.delete(orderId);
    console.log(`🔌 WebSocket unregistered for order ${orderId}`);
  }

  /**
   * Process job from queue
   */
  private async processJob(job: Job): Promise<any> {
    const { order } = job.data as { order: Order };
    
    console.log(`⚙️ Processing order ${order.id} (Attempt ${job.attemptsMade + 1})`);

    const sendUpdate = (message: WebSocketMessage) => {
      const ws = this.wsConnections.get(order.id);
      if (ws) {
        ws(message);
      }
    };

    try {
      const result = await this.orderService.processOrder(order, sendUpdate);
      console.log(`✅ Order ${order.id} completed successfully`);
      return result;
    } catch (error: any) {
      console.error(`❌ Order ${order.id} failed:`, error.message);
      
      // Send failure update
      sendUpdate({
        orderId: order.id,
        status: 'failed' as any,
        message: `Attempt ${job.attemptsMade + 1} failed: ${error.message}`,
        timestamp: new Date()
      });

      throw error; // Re-throw to trigger retry
    }
  }

  /**
   * Setup worker event listeners
   */
  private setupWorkerListeners(): void {
    this.worker.on('completed', (job: Job) => {
      console.log(`✅ Job ${job.id} completed`);
    });

    this.worker.on('failed', (job: Job | undefined, error: Error) => {
      if (job) {
        console.error(`❌ Job ${job.id} failed after ${job.attemptsMade} attempts:`, error.message);
      }
    });

    this.worker.on('error', (error: Error) => {
      console.error('❌ Worker error:', error);
    });
  }

  /**
   * Get queue stats
   */
  async getStats(): Promise<any> {
    const [waiting, active, completed, failed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount()
    ]);

    return { waiting, active, completed, failed };
  }

  /**
   * Cleanup on shutdown
   */
  async close(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
    console.log('🛑 Queue service closed');
  }
}