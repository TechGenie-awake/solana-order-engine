import { FastifyInstance } from 'fastify';
import { WebSocketMessage } from '../types/order.types';
import { QueueService } from '../services/queue.service';

export async function websocketRoutes(
  fastify: FastifyInstance,
  queueService: QueueService
): Promise<void> {
  
  /**
   * WebSocket endpoint for order status updates
   * ws://localhost:3000/ws/orders/:orderId
   */
  fastify.get('/ws/orders/:orderId', { websocket: true }, (connection, request) => {
    const { orderId } = request.params as { orderId: string };
    
    console.log(`🔌 WebSocket connected for order ${orderId}`);

    // Send initial connection confirmation
    connection.socket.send(JSON.stringify({
      orderId,
      status: 'connected',
      message: 'WebSocket connection established',
      timestamp: new Date()
    }));

    // Register this WebSocket connection for updates
    const sendUpdate = (message: WebSocketMessage) => {
      if (connection.socket.readyState === 1) { // 1 = OPEN
        connection.socket.send(JSON.stringify(message));
      }
    };

    queueService.registerWebSocket(orderId, sendUpdate);

    // Handle connection close
    connection.socket.on('close', () => {
      console.log(`🔌 WebSocket disconnected for order ${orderId}`);
      queueService.unregisterWebSocket(orderId);
    });

    // Handle errors
    connection.socket.on('error', (error) => {
      console.error(`❌ WebSocket error for order ${orderId}:`, error);
      queueService.unregisterWebSocket(orderId);
    });

    // Handle incoming messages (optional - for ping/pong)
    connection.socket.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === 'ping') {
          connection.socket.send(JSON.stringify({ type: 'pong', timestamp: new Date() }));
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    });
  });
}