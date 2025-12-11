/**
 * Prometheus Metrics for DABeacon
 * Exposes operational metrics for monitoring
 */

class MetricsCollector {
  private counters: Map<string, Map<string, number>> = new Map();
  private gauges: Map<string, Map<string, number>> = new Map();
  private histograms: Map<string, Map<string, number[]>> = new Map();

  /**
   * Increment a counter
   */
  incrementCounter(name: string, labels: Record<string, string> = {}, value: number = 1): void {
    const labelKey = this.getLabelKey(labels);
    
    if (!this.counters.has(name)) {
      this.counters.set(name, new Map());
    }
    
    const current = this.counters.get(name)!.get(labelKey) || 0;
    this.counters.get(name)!.set(labelKey, current + value);
  }

  /**
   * Set a gauge value
   */
  setGauge(name: string, value: number, labels: Record<string, string> = {}): void {
    const labelKey = this.getLabelKey(labels);
    
    if (!this.gauges.has(name)) {
      this.gauges.set(name, new Map());
    }
    
    this.gauges.get(name)!.set(labelKey, value);
  }

  /**
   * Observe a value in a histogram
   */
  observeHistogram(name: string, value: number, labels: Record<string, string> = {}): void {
    const labelKey = this.getLabelKey(labels);
    
    if (!this.histograms.has(name)) {
      this.histograms.set(name, new Map());
    }
    
    if (!this.histograms.get(name)!.has(labelKey)) {
      this.histograms.get(name)!.set(labelKey, []);
    }
    
    this.histograms.get(name)!.get(labelKey)!.push(value);
  }

  /**
   * Generate Prometheus text format output
   */
  exportMetrics(): string {
    let output = '';

    // Export counters
    for (const [name, labelMap] of this.counters) {
      output += `# TYPE ${name} counter\n`;
      for (const [labelKey, value] of labelMap) {
        output += `${name}${labelKey} ${value}\n`;
      }
    }

    // Export gauges
    for (const [name, labelMap] of this.gauges) {
      output += `# TYPE ${name} gauge\n`;
      for (const [labelKey, value] of labelMap) {
        output += `${name}${labelKey} ${value}\n`;
      }
    }

    // Export histograms (simplified - just count, sum, and buckets)
    for (const [name, labelMap] of this.histograms) {
      output += `# TYPE ${name} histogram\n`;
      for (const [labelKey, values] of labelMap) {
        const count = values.length;
        const sum = values.reduce((a, b) => a + b, 0);
        
        // Buckets: 0.1, 0.5, 1, 5, 10, 30, 60
        const buckets = [0.1, 0.5, 1, 5, 10, 30, 60];
        for (const bucket of buckets) {
          const le = values.filter(v => v <= bucket).length;
          output += `${name}_bucket${this.addLabel(labelKey, `le="${bucket}"`)} ${le}\n`;
        }
        output += `${name}_bucket${this.addLabel(labelKey, 'le="+Inf"')} ${count}\n`;
        output += `${name}_sum${labelKey} ${sum}\n`;
        output += `${name}_count${labelKey} ${count}\n`;
      }
    }

    return output;
  }

  private getLabelKey(labels: Record<string, string>): string {
    if (Object.keys(labels).length === 0) return '';
    
    const pairs = Object.entries(labels)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}="${v}"`);
    
    return `{${pairs.join(',')}}`;
  }

  private addLabel(existingLabels: string, newLabel: string): string {
    if (!existingLabels) return `{${newLabel}}`;
    return existingLabels.replace('}', `,${newLabel}}`);
  }

  /**
   * Reset all metrics (useful for testing)
   */
  reset(): void {
    this.counters.clear();
    this.gauges.clear();
    this.histograms.clear();
  }
}

// Global metrics collector
export const metrics = new MetricsCollector();

// Metric names (for type safety)
export const MetricNames = {
  // Poller metrics
  POLL_DURATION: 'dabeacon_poll_duration_seconds',
  POLL_ERRORS: 'dabeacon_poll_errors_total',
  
  // DA Fetcher metrics
  DA_FETCH_DURATION: 'dabeacon_da_fetch_duration_seconds',
  DA_FETCH_ERRORS: 'dabeacon_da_fetch_errors_total',
  DA_QUEUE_LENGTH: 'dabeacon_da_queue_length',
  
  // Submission metrics
  SUBMISSIONS_TOTAL: 'dabeacon_submissions_total',
  SUBMISSIONS_DA_FETCHABLE: 'dabeacon_submissions_da_fetchable_total',
  
  // Health score
  HEALTH_SCORE: 'dabeacon_health_score',
  
  // Circuit breaker
  CIRCUIT_BREAKER_STATE: 'dabeacon_circuit_breaker_state',
  
  // API metrics
  HTTP_REQUESTS_TOTAL: 'dabeacon_http_requests_total',
  HTTP_REQUEST_DURATION: 'dabeacon_http_request_duration_seconds',
};

/**
 * Timer helper for measuring duration
 */
export class Timer {
  private startTime: number;
  private metricName: string;
  private labels: Record<string, string>;

  constructor(metricName: string, labels: Record<string, string> = {}) {
    this.startTime = Date.now();
    this.metricName = metricName;
    this.labels = labels;
  }

  /**
   * Stop timer and record observation
   */
  end(): number {
    const durationSeconds = (Date.now() - this.startTime) / 1000;
    metrics.observeHistogram(this.metricName, durationSeconds, this.labels);
    return durationSeconds;
  }
}
