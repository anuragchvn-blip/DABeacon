/**
 * Circuit Breaker Implementation
 * Prevents cascading failures by temporarily disabling unhealthy resources
 */

export enum CircuitState {
  CLOSED = 'CLOSED',     // Normal operation
  OPEN = 'OPEN',         // Circuit tripped, requests fail fast
  HALF_OPEN = 'HALF_OPEN', // Testing if resource recovered
}

export interface CircuitBreakerConfig {
  failureThreshold: number;     // Number of failures before opening
  resetTimeout: number;          // Milliseconds before attempting half-open
  halfOpenMaxAttempts: number;  // Requests allowed in half-open state
}

class CircuitBreakerInstance {
  private state: CircuitState = CircuitState.CLOSED;
  private failures = 0;
  private lastFailureTime?: number;
  private halfOpenAttempts = 0;
  private config: CircuitBreakerConfig;

  constructor(config: CircuitBreakerConfig) {
    this.config = config;
  }

  /**
   * Check if circuit allows requests
   */
  canExecute(): boolean {
    if (this.state === CircuitState.CLOSED) {
      return true;
    }

    if (this.state === CircuitState.OPEN) {
      // Check if timeout elapsed
      if (this.lastFailureTime && Date.now() - this.lastFailureTime >= this.config.resetTimeout) {
        this.state = CircuitState.HALF_OPEN;
        this.halfOpenAttempts = 0;
        return true;
      }
      return false;
    }

    // HALF_OPEN: allow limited requests
    return this.halfOpenAttempts < this.config.halfOpenMaxAttempts;
  }

  /**
   * Record successful execution
   */
  recordSuccess(): void {
    if (this.state === CircuitState.HALF_OPEN) {
      // Success in half-open means resource recovered
      this.state = CircuitState.CLOSED;
      this.failures = 0;
      this.halfOpenAttempts = 0;
    } else if (this.state === CircuitState.CLOSED) {
      // Reset failure count on success
      this.failures = 0;
    }
  }

  /**
   * Record failed execution
   */
  recordFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();

    if (this.state === CircuitState.HALF_OPEN) {
      // Failure in half-open means resource still unhealthy
      this.state = CircuitState.OPEN;
      this.halfOpenAttempts = 0;
      return;
    }
    
    if (this.state === CircuitState.CLOSED && this.failures >= this.config.failureThreshold) {
      // Trip circuit
      this.state = CircuitState.OPEN;
    }
  }

  /**
   * Get current state
   */
  getState(): CircuitState {
    return this.state;
  }

  /**
   * Get failure count
   */
  getFailureCount(): number {
    return this.failures;
  }

  /**
   * Manually reset circuit
   */
  reset(): void {
    this.state = CircuitState.CLOSED;
    this.failures = 0;
    this.halfOpenAttempts = 0;
    this.lastFailureTime = undefined;
  }
}

/**
 * Circuit Breaker Manager
 * Manages circuit breakers per resource (L2)
 */
export class CircuitBreakerManager {
  private breakers: Map<string, CircuitBreakerInstance> = new Map();
  private defaultConfig: CircuitBreakerConfig;

  constructor(defaultConfig?: Partial<CircuitBreakerConfig>) {
    this.defaultConfig = {
      failureThreshold: parseInt(process.env.CIRCUIT_BREAKER_THRESHOLD || '5'),
      resetTimeout: parseInt(process.env.CIRCUIT_BREAKER_TIMEOUT_MS || '60000'),
      halfOpenMaxAttempts: 3,
      ...defaultConfig,
    };
  }

  /**
   * Get or create circuit breaker for resource
   */
  private getBreaker(resourceId: string): CircuitBreakerInstance {
    if (!this.breakers.has(resourceId)) {
      this.breakers.set(resourceId, new CircuitBreakerInstance(this.defaultConfig));
    }
    return this.breakers.get(resourceId)!;
  }

  /**
   * Execute function with circuit breaker protection
   */
  async execute<T>(
    resourceId: string,
    fn: () => Promise<T>
  ): Promise<T> {
    const breaker = this.getBreaker(resourceId);

    if (!breaker.canExecute()) {
      throw new Error(`Circuit breaker OPEN for resource: ${resourceId}`);
    }

    try {
      const result = await fn();
      breaker.recordSuccess();
      return result;
    } catch (error) {
      breaker.recordFailure();
      throw error;
    }
  }

  /**
   * Get circuit state for resource
   */
  getState(resourceId: string): CircuitState {
    return this.getBreaker(resourceId).getState();
  }

  /**
   * Get failure count for resource
   */
  getFailureCount(resourceId: string): number {
    return this.getBreaker(resourceId).getFailureCount();
  }

  /**
   * Manually reset circuit for resource
   */
  reset(resourceId: string): void {
    this.getBreaker(resourceId).reset();
  }

  /**
   * Get all circuit states (for monitoring)
   */
  getAllStates(): Map<string, { state: CircuitState; failures: number }> {
    const states = new Map();
    for (const [resourceId, breaker] of this.breakers) {
      states.set(resourceId, {
        state: breaker.getState(),
        failures: breaker.getFailureCount(),
      });
    }
    return states;
  }
}

// Global circuit breaker manager
export const circuitBreaker = new CircuitBreakerManager();
