# Solana Order Execution Engine

A robust order execution engine for Solana that routes orders between Raydium and Meteora DEXs to find the best price. This project implements a mock version of the DEX interactions for architecture demonstration.

## Features

- **Smart Routing**: Automatically compares prices between Raydium and Meteora.
- **WebSocket Updates**: Real-time status streaming (Pending -> Routing -> Building -> Submitted -> Confirmed).
- **Queue System**: Handles concurrent orders with BullMQ and Redis.
- **Resilience**: Exponential back-off retry logic for failed orders.
- **Mock Implementation**: Simulates network latency and price variance for realistic testing.

## Tech Stack

- **Runtime**: Node.js + TypeScript
- **Framework**: Fastify
- **Queue**: BullMQ + Redis
- **Database**: PostgreSQL (Order history)
- **Testing**: Jest

## Prerequisites

- Node.js >= 18
- Redis (running on default port 6379)
- PostgreSQL (running on default port 5432)

## Setup

1.  **Install dependencies**
    ```bash
    npm install
    ```

2.  **Configure Environment**
    Create a `.env` file (or use defaults):
    ```env
    PORT=3000
    REDIS_HOST=localhost
    REDIS_PORT=6379
    DB_HOST=localhost
    DB_PORT=5432
    DB_NAME=order_engine
    DB_USER=postgres
    DB_PASSWORD=postgres
    MOCK_EXECUTION=true
    ```

3.  **Start the Server**
    ```bash
    npm run dev
    ```

## API Documentation

### Submit Order
`POST /api/orders/execute`

```json
{
  "type": "MARKET",
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amountIn": 1
}
```

### Get Order Status
`GET /api/orders/:orderId`

### WebSocket Updates
Connect to: `ws://localhost:3000/ws/orders/:orderId`

## Testing

Run the unit tests:
```bash
npm test
```

## Architecture

1.  **Order Submission**: User submits an order via HTTP.
2.  **Queueing**: Order is validated and added to the BullMQ queue.
3.  **Processing**: Worker picks up the job.
4.  **Routing**: `DexRouterService` queries both DEXs (mocked) for quotes.
5.  **Execution**: The best quote is selected and "executed" (mocked delay).
6.  **Updates**: Status changes are pushed via WebSocket to the client.
7.  **Persistence**: Final result is saved to PostgreSQL.
