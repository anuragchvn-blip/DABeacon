/**
 * Statistical Anomaly Detector using Welford's online algorithm
 * Calculates running mean and variance to determine Z-Scores.
 */
export class AnomalyDetector {
  private count: number = 0;
  private mean: number = 0;
  private m2: number = 0; // Sum of squares of differences from the current mean

  constructor(private windowSize: number = 1000) {}

  /**
   * Update stats with a new value
   */
  update(value: number): void {
    this.count++;
    const delta = value - this.mean;
    this.mean += delta / this.count;
    const delta2 = value - this.mean;
    this.m2 += delta * delta2;

    // Optional: Rolling window reset to adapt to changing baselines over long time
    if (this.count > this.windowSize) {
      // Decay stats slightly to give more weight to recent data
      // This is a simplified decay, for true rolling window we'd need a queue
      this.count = Math.floor(this.windowSize / 2);
      this.m2 = this.m2 / 2;
    }
  }

  /**
   * Calculate Z-Score for a value
   * Z = (x - mean) / stdDev
   */
  getZScore(value: number): number {
    if (this.count < 2) return 0;
    const variance = this.m2 / (this.count - 1);
    const stdDev = Math.sqrt(variance);
    
    if (stdDev === 0) return 0;
    
    return (value - this.mean) / stdDev;
  }

  getStats(): { mean: number; stdDev: number; count: number } {
    const variance = this.count > 1 ? this.m2 / (this.count - 1) : 0;
    return {
      mean: this.mean,
      stdDev: Math.sqrt(variance),
      count: this.count
    };
  }
}
