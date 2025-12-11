import { computeScore, ScoreInputs } from '../score.js';

describe('Score Calculations', () => {
  describe('calculateAvailability', () => {
    it('should return 1.0 when all submissions are fetchable', () => {
      const inputs: ScoreInputs = {
        totalSubmissions: 100,
        fetchableCount: 100,
        delays: [],
      };
      const result = computeScore(inputs);
      expect(result.availability).toBe(1.0);
    });

    it('should return 0.5 when half are fetchable', () => {
      const inputs: ScoreInputs = {
        totalSubmissions: 100,
        fetchableCount: 50,
        delays: [],
      };
      const result = computeScore(inputs);
      expect(result.availability).toBe(0.5);
    });

    it('should handle zero submissions', () => {
      const inputs: ScoreInputs = {
        totalSubmissions: 0,
        fetchableCount: 0,
        delays: [],
      };
      const result = computeScore(inputs);
      expect(result.availability).toBe(1.0);
    });
  });

  describe('calculateMedianDelay', () => {
    it('should calculate median for odd number of delays', () => {
      const inputs: ScoreInputs = {
        totalSubmissions: 5,
        fetchableCount: 5,
        delays: [10, 20, 30, 40, 50],
      };
      const result = computeScore(inputs);
      expect(result.medianDelay).toBe(30);
    });

    it('should calculate median for even number of delays', () => {
      const inputs: ScoreInputs = {
        totalSubmissions: 4,
        fetchableCount: 4,
        delays: [10, 20, 30, 40],
      };
      const result = computeScore(inputs);
      expect(result.medianDelay).toBe(25);
    });

    it('should return null for empty delays', () => {
      const inputs: ScoreInputs = {
        totalSubmissions: 100,
        fetchableCount: 100,
        delays: [],
      };
      const result = computeScore(inputs);
      expect(result.medianDelay).toBeNull();
    });
  });

  describe('normalizeDelay', () => {
    it('should return 1.0 for null median delay', () => {
      const inputs: ScoreInputs = {
        totalSubmissions: 100,
        fetchableCount: 100,
        delays: [],
      };
      const result = computeScore(inputs);
      expect(result.normalizedDelay).toBe(1.0);
    });

    it('should penalize large delays sub-linearly', () => {
      const inputs1: ScoreInputs = {
        totalSubmissions: 1,
        fetchableCount: 1,
        delays: [60], // 1 minute
      };
      const inputs2: ScoreInputs = {
        totalSubmissions: 1,
        fetchableCount: 1,
        delays: [600], // 10 minutes
      };

      const result1 = computeScore(inputs1);
      const result2 = computeScore(inputs2);

      // Normalized delay should decrease with larger delays
      expect(result2.normalizedDelay).toBeLessThan(result1.normalizedDelay);
      
      // Both should be in (0, 1]
      expect(result1.normalizedDelay).toBeGreaterThan(0);
      expect(result1.normalizedDelay).toBeLessThanOrEqual(1);
      expect(result2.normalizedDelay).toBeGreaterThan(0);
      expect(result2.normalizedDelay).toBeLessThanOrEqual(1);
    });
  });

  describe('healthScore', () => {
    it('should return high score for perfect availability and zero delay', () => {
      const inputs: ScoreInputs = {
        totalSubmissions: 100,
        fetchableCount: 100,
        delays: [0, 0, 0],
      };
      const result = computeScore(inputs);
      
      // Score should be close to 1 (perfect)
      expect(result.healthScore).toBeGreaterThan(0.9);
    });

    it('should return low score for poor availability', () => {
      const inputs: ScoreInputs = {
        totalSubmissions: 100,
        fetchableCount: 10,
        delays: [],
      };
      const result = computeScore(inputs);
      
      // Score should be low due to poor availability
      expect(result.healthScore).toBeLessThan(0.5);
    });

    it('should penalize high delays', () => {
      const inputs1: ScoreInputs = {
        totalSubmissions: 100,
        fetchableCount: 100,
        delays: Array(100).fill(60), // 1 minute delays
      };
      const inputs2: ScoreInputs = {
        totalSubmissions: 100,
        fetchableCount: 100,
        delays: Array(100).fill(3600), // 1 hour delays
      };

      const result1 = computeScore(inputs1);
      const result2 = computeScore(inputs2);

      // Higher delays should result in lower score
      expect(result2.healthScore).toBeLessThan(result1.healthScore);
    });

    it('should return score in [0, 1] range', () => {
      const testCases: ScoreInputs[] = [
        { totalSubmissions: 100, fetchableCount: 100, delays: [0] },
        { totalSubmissions: 100, fetchableCount: 0, delays: [] },
        { totalSubmissions: 100, fetchableCount: 50, delays: [300] },
        { totalSubmissions: 0, fetchableCount: 0, delays: [] },
      ];

      testCases.forEach((inputs) => {
        const result = computeScore(inputs);
        expect(result.healthScore).toBeGreaterThanOrEqual(0);
        expect(result.healthScore).toBeLessThanOrEqual(1);
      });
    });
  });

  describe('complete score components', () => {
    it('should compute all components correctly', () => {
      const inputs: ScoreInputs = {
        totalSubmissions: 100,
        fetchableCount: 90,
        delays: [30, 60, 90, 120], // various delays
      };

      const result = computeScore(inputs);

      expect(result.availability).toBe(0.9);
      expect(result.missingRate).toBe(0.1);
      expect(result.medianDelay).toBe(75); // median of [30, 60, 90, 120]
      expect(result.normalizedDelay).toBeGreaterThan(0);
      expect(result.normalizedDelay).toBeLessThan(1);
      expect(result.healthScore).toBeGreaterThan(0);
      expect(result.healthScore).toBeLessThan(1);
    });
  });
});
