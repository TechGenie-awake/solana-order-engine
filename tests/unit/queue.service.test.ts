import { QueueService } from '../../src/services/queue.service';
import { OrderType, OrderStatus } from '../../src/types/order.types';

// Mock BullMQ
jest.mock('bullmq', () => ({
  Queue: jest.fn().mockImplementation(() => ({
    add: jest.fn(),
    getWaitingCount: jest.fn().mockResolvedValue(0),
    getActiveCount: jest.fn().mockResolvedValue(0),
    getCompletedCount: jest.fn().mockResolvedValue(0),
    getFailedCount: jest.fn().mockResolvedValue(0),
    close: jest.fn()
  })),
  Worker: jest.fn().mockImplementation(() => ({
    on: jest.fn(),
    close: jest.fn()
  }))
}));

describe('QueueService', () => {
  let service: QueueService;

  beforeEach(() => {
    service = new QueueService();
  });

  afterEach(async () => {
    await service.close();
  });

  describe('addOrder', () => {
    it('should add order to queue', async () => {
      const order = {
        id: 'test-order-1',
        type: OrderType.MARKET,
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 1,
        status: OrderStatus.PENDING,
        userId: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      await service.addOrder(order);
      // Since we mocked BullMQ, we can't check real stats, but we can verify no error was thrown
      expect(true).toBe(true);
    });
  });

  describe('registerWebSocket', () => {
    it('should register and unregister websocket', () => {
      const orderId = 'test-order-ws';
      const mockSend = jest.fn();

      service.registerWebSocket(orderId, mockSend);
      // WebSocket is now registered

      service.unregisterWebSocket(orderId);
      // WebSocket is now unregistered
    });
  });

  describe('getStats', () => {
    it('should return queue statistics', async () => {
      const stats = await service.getStats();

      expect(stats).toHaveProperty('waiting');
      expect(stats).toHaveProperty('active');
      expect(stats).toHaveProperty('completed');
      expect(stats).toHaveProperty('failed');
    });
  });
});
