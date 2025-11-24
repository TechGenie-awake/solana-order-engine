import { DexName, DexQuote } from '../types/order.types';
import { config } from '../config';

export class DexRouterService {
  
  /**
   * Gets price quote from Raydium DEX
   */
  async getRaydiumQuote(
    tokenIn: string,
    tokenOut: string,
    amountIn: number
  ): Promise<DexQuote> {
    // Simulate network delay (150-250ms)
    await this.sleep(150 + Math.random() * 100);

    const basePrice = this.getBasePrice(tokenIn, tokenOut);
    const fee = 0.003; // 0.3% fee
    
    // Add price variance (98-102% of base)
    const priceWithVariance = basePrice * (0.98 + Math.random() * 0.04);
    const estimatedOutput = (amountIn * priceWithVariance) * (1 - fee);

    return {
      dex: DexName.RAYDIUM,
      price: priceWithVariance,
      fee,
      estimatedOutput,
      timestamp: new Date()
    };
  }

  /**
   * Gets price quote from Meteora DEX
   */
  async getMeteorQuote(
    tokenIn: string,
    tokenOut: string,
    amountIn: number
  ): Promise<DexQuote> {
    await this.sleep(150 + Math.random() * 100);

    const basePrice = this.getBasePrice(tokenIn, tokenOut);
    const fee = 0.002; // 0.2% fee (slightly cheaper)
    
    // Different variance range (97-103%)
    const priceWithVariance = basePrice * (0.97 + Math.random() * 0.06);
    const estimatedOutput = (amountIn * priceWithVariance) * (1 - fee);

    return {
      dex: DexName.METEORA,
      price: priceWithVariance,
      fee,
      estimatedOutput,
      timestamp: new Date()
    };
  }

  /**
   * Compares both DEXs and returns best quote
   */
  async getBestQuote(
    tokenIn: string,
    tokenOut: string,
    amountIn: number
  ): Promise<{ best: DexQuote; alternative: DexQuote }> {
    console.log(`🔍 Fetching quotes for ${amountIn} ${tokenIn} → ${tokenOut}`);

    // Fetch both quotes in parallel
    const [raydiumQuote, meteoraQuote] = await Promise.all([
      this.getRaydiumQuote(tokenIn, tokenOut, amountIn),
      this.getMeteorQuote(tokenIn, tokenOut, amountIn)
    ]);

    console.log(`📊 Raydium: ${raydiumQuote.estimatedOutput.toFixed(4)} ${tokenOut}`);
    console.log(`📊 Meteora: ${meteoraQuote.estimatedOutput.toFixed(4)} ${tokenOut}`);

    // Choose highest output
    const best = raydiumQuote.estimatedOutput > meteoraQuote.estimatedOutput
      ? raydiumQuote
      : meteoraQuote;
    
    const alternative = best === raydiumQuote ? meteoraQuote : raydiumQuote;

    const savings = best.estimatedOutput - alternative.estimatedOutput;
    console.log(`✅ Best: ${best.dex.toUpperCase()} (saves ${savings.toFixed(4)} ${tokenOut})`);

    return { best, alternative };
  }

  /**
   * Executes swap on chosen DEX
   */
  async executeSwap(
    dex: DexName,
    tokenIn: string,
    tokenOut: string,
    amountIn: number,
    expectedOutput: number
  ): Promise<{ txHash: string; executedPrice: number; executedAmount: number }> {
    console.log(`⚡ Executing swap on ${dex.toUpperCase()}...`);

    // Simulate execution delay (2-3 seconds)
    await this.sleep(config.dex.executionDelay + Math.random() * 500);

    // Simulate slippage (0-1%)
    const slippage = 0.99 + Math.random() * 0.01;
    const executedAmount = expectedOutput * slippage;
    const executedPrice = executedAmount / amountIn;

    const txHash = this.generateMockTxHash();

    console.log(`✅ Swap executed! TX: ${txHash}`);

    return {
      txHash,
      executedPrice,
      executedAmount
    };
  }

  /**
   * Mock base prices for token pairs
   */
  private getBasePrice(tokenIn: string, tokenOut: string): number {
    const prices: Record<string, number> = {
      'SOL-USDC': 100,
      'SOL-USDT': 100,
      'USDC-USDT': 1,
      'USDT-USDC': 1
    };

    const pair = `${tokenIn}-${tokenOut}`;
    return prices[pair] || 1;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Generate fake Solana transaction hash (88 characters)
   */
  private generateMockTxHash(): string {
    const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let hash = '';
    for (let i = 0; i < 88; i++) {
      hash += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return hash;
  }
}