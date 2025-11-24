import { Pool } from 'pg';
import { config } from '../config';

export const pool = new Pool({
  host: config.database.host,
  port: config.database.port,
  database: config.database.database,
  user: config.database.user,
  password: config.database.password
});

export async function initializeDatabase(): Promise<void> {
  const client = await pool.connect();
  
  try {
    console.log('🔄 Initializing database...');

    // Create orders table
    await client.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id VARCHAR(50) PRIMARY KEY,
        type VARCHAR(20) NOT NULL,
        token_in VARCHAR(20) NOT NULL,
        token_out VARCHAR(20) NOT NULL,
        amount_in DECIMAL NOT NULL,
        status VARCHAR(20) NOT NULL,
        user_id VARCHAR(50),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Create executions table
    await client.query(`
      CREATE TABLE IF NOT EXISTS executions (
        id SERIAL PRIMARY KEY,
        order_id VARCHAR(50) REFERENCES orders(id),
        tx_hash VARCHAR(100),
        executed_price DECIMAL,
        executed_amount DECIMAL,
        dex VARCHAR(20),
        timestamp TIMESTAMP DEFAULT NOW()
      )
    `);

    // Create indexes for performance
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
    `);

    console.log('✅ Database initialized successfully');
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    throw error;
  } finally {
    client.release();
  }
}