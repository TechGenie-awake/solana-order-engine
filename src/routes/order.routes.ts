import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { OrderSubmitRequest, OrderType } from '../types/order.types';
import { OrderService } from '../services/order.service';
import { QueueService } from '../services/queue.service';

export async function orderRoutes(
  fastify: FastifyInstance,
  queueService: QueueService
): Promise<void> {
  const orderService = new OrderService();

  /**
   * POST /api/orders/execute
   * Submit new order and upgrade to WebSocket
   */
  fastify.post<{ Body: OrderSubmitRequest }>(
    '/api/orders/execute',
    async (request: FastifyRequest<{ Body: OrderSubmitRequest }>, reply: FastifyReply) => {
      try {
        // Validate request
        const { type, tokenIn, tokenOut, amountIn } = request.body;

        if (!type || !tokenIn || !tokenOut || !amountIn) {
          return reply.code(400).send({
            error: 'Missing required fields: type, tokenIn, tokenOut, amountIn'
          });
        }

        if (amountIn <= 0) {
          return reply.code(400).send({
            error: 'amountIn must be greater than 0'
          });
        }

        if (!Object.values(OrderType).includes(type)) {
          return reply.code(400).send({
            error: `Invalid order type. Must be one of: ${Object.values(OrderType).join(', ')}`
          });
        }

        // Create order in database
        const order = await orderService.createOrder(request.body);

        // Add to processing queue
        await queueService.addOrder(order);

        // Return order ID and WebSocket upgrade instructions
        return reply.code(201).send({
          orderId: order.id,
          status: order.status,
          message: 'Order submitted. Connect to WebSocket for updates.',
          websocketUrl: `/ws/orders/${order.id}`
        });

      } catch (error: any) {
        console.error('Error submitting order:', error);
        return reply.code(500).send({
          error: 'Failed to submit order',
          details: error.message
        });
      }
    }
  );

  /**
   * GET /api/orders/:orderId
   * Get order status
   */
  fastify.get<{ Params: { orderId: string } }>(
    '/api/orders/:orderId',
    async (request: FastifyRequest<{ Params: { orderId: string } }>, reply: FastifyReply) => {
      try {
        const { orderId } = request.params;
        const order = await orderService.getOrder(orderId);

        if (!order) {
          return reply.code(404).send({
            error: 'Order not found'
          });
        }

        return reply.send(order);

      } catch (error: any) {
        console.error('Error fetching order:', error);
        return reply.code(500).send({
          error: 'Failed to fetch order',
          details: error.message
        });
      }
    }
  );

  /**
   * GET /api/queue/stats
   * Get queue statistics
   */
  fastify.get('/api/queue/stats', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const stats = await queueService.getStats();
      return reply.send(stats);
    } catch (error: any) {
      console.error('Error fetching queue stats:', error);
      return reply.code(500).send({
        error: 'Failed to fetch queue stats',
        details: error.message
      });
    }
  });
}