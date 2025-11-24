export enum OrderType {
  MARKET = 'market',
  LIMIT = 'limit',
  SNIPER = 'sniper'
}

export enum OrderStatus {
  PENDING = 'pending',
  ROUTING = 'routing',
  BUILDING = 'building',
  SUBMITTED = 'submitted',
  CONFIRMED = 'confirmed',
  FAILED = 'failed'
}

export enum DexName {
  RAYDIUM = 'raydium',
  METEORA = 'meteora'
}

export interface Order {
  id: string;
  type: OrderType;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  status: OrderStatus;
  userId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DexQuote {
  dex: DexName;
  price: number;
  fee: number;
  estimatedOutput: number;
  timestamp: Date;
}

export interface ExecutionResult {
  orderId: string;
  txHash: string;
  executedPrice: number;
  executedAmount: number;
  dex: DexName;
  timestamp: Date;
}

export interface OrderSubmitRequest {
  type: OrderType;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
}

export interface WebSocketMessage {
  orderId: string;
  status: OrderStatus;
  message?: string;
  data?: any;
  timestamp: Date;
}