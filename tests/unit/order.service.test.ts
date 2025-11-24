import { OrderService } from '../../src/services/order.service';
import { OrderType, OrderStatus } from '../../src/types/order.types';
import { pool } from '../../src/models/database';

// Mock database pool
jest.mock('../../src/models/database', () => ({
  pool: {
    query: jest.fn(),
    end: jest.fn()
  }
}));

describe('OrderService', () => {
  let service: OrderService;

  beforeEach(() => {
    service = new OrderService();
    jest.clearAllMocks();
  });

  describe('createOrder', () => {
    it('should create order with PENDING status', async () => {
      const request = {
        type: OrderType.MARKET,
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 1
      };

      const mockOrder = {
        id: 'test-id',
        type: OrderType.MARKET,
        token_in: 'SOL',
        token_out: 'USDC',
        amount_in: '1',
        status: OrderStatus.PENDING,
        created_at: new Date(),
        updated_at: new Date()
      };

      (pool.query as jest.Mock).mockResolvedValue({ rows: [mockOrder] });

      const order = await service.createOrder(request);

      expect(order).toHaveProperty('id');
      expect(order.status).toBe(OrderStatus.PENDING);
      expect(order.type).toBe(OrderType.MARKET);
      expect(order.amountIn).toBe(1);
    });
  });

  describe('updateOrderStatus', () => {
    it('should update order status successfully', async () => {
      const orderId = 'test-id';
      (pool.query as jest.Mock).mockResolvedValue({ rowCount: 1 });

      await service.updateOrderStatus(orderId, OrderStatus.ROUTING);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE orders'),
        [OrderStatus.ROUTING, orderId]
      );
    });
  });

  describe('getOrder', () => {
    it('should return null for non-existent order', async () => {
      (pool.query as jest.Mock).mockResolvedValue({ rows: [] });
      const order = await service.getOrder('non-existent-id');
      expect(order).toBeNull();
    });

    it('should retrieve existing order', async () => {
      const mockOrder = {
        id: 'test-id',
        type: OrderType.MARKET,
        token_in: 'SOL',
        token_out: 'USDC',
        amount_in: '5',
        status: OrderStatus.PENDING,
        created_at: new Date(),
        updated_at: new Date()
      };

      (pool.query as jest.Mock).mockResolvedValue({ rows: [mockOrder] });

      const retrieved = await service.getOrder('test-id');

      expect(retrieved).not.toBeNull();
      expect(retrieved?.id).toBe('test-id');
    });
  });
});
