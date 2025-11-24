import { v4 as uuidv4 } from 'uuid';
import { pool } from '../models/database';
import { DexRouterService } from './dex-router.service';
import {
  Order,
  OrderType,
  OrderStatus,
  OrderSubmitRequest,
  ExecutionResult,
  WebSocketMessage
} from '../types/order.types';

export class OrderService {
  private dexRouter: DexRouterService;

  constructor() {
    this.dexRouter = new DexRouterService();
  }

  /**
   * Creates new order in database
   */
  async createOrder(request: OrderSubmitRequest): Promise<Order> {
    const orderId = uuidv4();
    
    const query = `
      INSERT INTO orders (id, type, token_in, token_out, amount_in, status, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
      RETURNING *
    `;

    const values = [
      orderId,
      request.type,
      request.tokenIn,
      request.tokenOut,
      request.amountIn,
      OrderStatus.PENDING
    ];

    const result = await pool.query(query, values);
    const row = result.rows[0];

    return this.mapRowToOrder(row);
  }

  /**
   * Updates order status
   */
  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
    const query = `
      UPDATE orders 
      SET status = $1, updated_at = NOW()
      WHERE id = $2
    `;
    
    await pool.query(query, [status, orderId]);
  }

  /**
   * Saves execution result
   */
  async saveExecution(execution: ExecutionResult): Promise<void> {
    const query = `
      INSERT INTO executions (order_id, tx_hash, executed_price, executed_amount, dex, timestamp)
      VALUES ($1, $2, $3, $4, $5, $6)
    `;

    const values = [
      execution.orderId,
      execution.txHash,
      execution.executedPrice,
      execution.executedAmount,
      execution.dex,
      execution.timestamp
    ];

    await pool.query(query, values);
  }

  /**
   * Main execution flow - processes the order through all stages
   */
  async processOrder(
    order: Order,
    sendUpdate: (message: WebSocketMessage) => void
  ): Promise<ExecutionResult> {
    try {
      // STAGE 1: ROUTING
      await this.updateOrderStatus(order.id, OrderStatus.ROUTING);
      sendUpdate({
        orderId: order.id,
        status: OrderStatus.ROUTING,
        message: 'Comparing prices across DEXs...',
        timestamp: new Date()
      });

      const { best } = await this.dexRouter.getBestQuote(
        order.tokenIn,
        order.tokenOut,
        order.amountIn
      );

      // STAGE 2: BUILDING
      await this.updateOrderStatus(order.id, OrderStatus.BUILDING);
      sendUpdate({
        orderId: order.id,
        status: OrderStatus.BUILDING,
        message: `Building transaction on ${best.dex}...`,
        data: { 
          selectedDex: best.dex, 
          estimatedOutput: best.estimatedOutput 
        },
        timestamp: new Date()
      });

      await this.sleep(500);

      // STAGE 3: SUBMITTED
      await this.updateOrderStatus(order.id, OrderStatus.SUBMITTED);
      sendUpdate({
        orderId: order.id,
        status: OrderStatus.SUBMITTED,
        message: 'Transaction submitted to blockchain...',
        timestamp: new Date()
      });

      // STAGE 4: EXECUTE
      const result = await this.dexRouter.executeSwap(
        best.dex,
        order.tokenIn,
        order.tokenOut,
        order.amountIn,
        best.estimatedOutput
      );

      // STAGE 5: CONFIRMED
      const execution: ExecutionResult = {
        orderId: order.id,
        txHash: result.txHash,
        executedPrice: result.executedPrice,
        executedAmount: result.executedAmount,
        dex: best.dex,
        timestamp: new Date()
      };

      await this.saveExecution(execution);
      await this.updateOrderStatus(order.id, OrderStatus.CONFIRMED);

      sendUpdate({
        orderId: order.id,
        status: OrderStatus.CONFIRMED,
        message: 'Order executed successfully!',
        data: {
          txHash: result.txHash,
          executedAmount: result.executedAmount,
          dex: best.dex
        },
        timestamp: new Date()
      });

      return execution;

    } catch (error: any) {
      await this.updateOrderStatus(order.id, OrderStatus.FAILED);
      
      sendUpdate({
        orderId: order.id,
        status: OrderStatus.FAILED,
        message: error.message || 'Execution failed',
        data: { error: error.message },
        timestamp: new Date()
      });

      throw error;
    }
  }

  /**
   * Get order by ID
   */
  async getOrder(orderId: string): Promise<Order | null> {
    const query = 'SELECT * FROM orders WHERE id = $1';
    const result = await pool.query(query, [orderId]);
    
    if (result.rows.length === 0) return null;

    return this.mapRowToOrder(result.rows[0]);
  }

  private mapRowToOrder(row: any): Order {
    return {
      id: row.id,
      type: row.type,
      tokenIn: row.token_in,
      tokenOut: row.token_out,
      amountIn: parseFloat(row.amount_in),
      status: row.status,
      userId: row.user_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}