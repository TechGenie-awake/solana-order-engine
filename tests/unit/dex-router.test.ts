import { DexRouterService } from '../../src/services/dex-router.service';
import { DexName } from '../../src/types/order.types';

describe('DexRouterService', () => {
  let service: DexRouterService;

  beforeEach(() => {
    service = new DexRouterService();
  });

  describe('getRaydiumQuote', () => {
    it('should return valid quote with correct structure', async () => {
      const quote = await service.getRaydiumQuote('SOL', 'USDC', 1);
      
      expect(quote).toHaveProperty('dex', DexName.RAYDIUM);
      expect(quote).toHaveProperty('price');
      expect(quote).toHaveProperty('fee', 0.003);
      expect(quote).toHaveProperty('estimatedOutput');
      expect(quote.estimatedOutput).toBeGreaterThan(0);
    });

    it('should apply fee correctly', async () => {
      const quote = await service.getRaydiumQuote('SOL', 'USDC', 100);
      const expectedMin = 100 * 95 * 0.997; // Min price * (1 - fee)
      const expectedMax = 100 * 105 * 0.997; // Max price * (1 - fee)
      
      expect(quote.estimatedOutput).toBeGreaterThan(expectedMin);
      expect(quote.estimatedOutput).toBeLessThan(expectedMax);
    });
  });

  describe('getMeteorQuote', () => {
    it('should return valid quote with lower fee', async () => {
      const quote = await service.getMeteorQuote('SOL', 'USDC', 1);
      
      expect(quote).toHaveProperty('dex', DexName.METEORA);
      expect(quote).toHaveProperty('fee', 0.002);
      expect(quote.estimatedOutput).toBeGreaterThan(0);
    });
  });

  describe('getBestQuote', () => {
    it('should return both quotes and select best', async () => {
      const result = await service.getBestQuote('SOL', 'USDC', 10);
      
      expect(result).toHaveProperty('best');
      expect(result).toHaveProperty('alternative');
      expect(result.best.estimatedOutput).toBeGreaterThanOrEqual(
        result.alternative.estimatedOutput
      );
    });

    it('should compare quotes correctly', async () => {
      const result = await service.getBestQuote('SOL', 'USDC', 100);
      const difference = Math.abs(
        result.best.estimatedOutput - result.alternative.estimatedOutput
      );
      
      expect(difference).toBeGreaterThan(0);
    });
  });

  describe('executeSwap', () => {
    it('should execute swap and return transaction hash', async () => {
      const result = await service.executeSwap(
        DexName.RAYDIUM,
        'SOL',
        'USDC',
        10,
        1000
      );
      
      expect(result).toHaveProperty('txHash');
      expect(result.txHash).toHaveLength(88);
      expect(result).toHaveProperty('executedPrice');
      expect(result).toHaveProperty('executedAmount');
    });

    it('should apply slippage tolerance', async () => {
      const expectedOutput = 1000;
      const result = await service.executeSwap(
        DexName.METEORA,
        'SOL',
        'USDC',
        10,
        expectedOutput
      );
      
      expect(result.executedAmount).toBeLessThanOrEqual(expectedOutput);
      expect(result.executedAmount).toBeGreaterThan(expectedOutput * 0.98);
    });
  });
});
