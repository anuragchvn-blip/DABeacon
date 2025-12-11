/**
 * DA Health Score Calculations
 * Exact formulas from specification
 */

export interface ScoreInputs {
  totalSubmissions: number;
  fetchableCount: number;
  delays: number[]; // delays in seconds for submissions with both timestamps
}

export interface ScoreComponents {
  availability: number; // A
  medianDelay: number | null; // Dm in seconds
  normalizedDelay: number; // Dn
  missingRate: number; // M
  healthScore: number; // S
}

// Default weights from specification
const DEFAULT_WEIGHTS = {
  wA: 2.0,
  wD: 1.0,
  wM: 1.0,
  b: 1.5,
};

/**
 * Calculate availability rate: A = N_fetchable / N
 */
export function calculateAvailability(
  totalSubmissions: number,
  fetchableCount: number
): number {
  if (totalSubmissions === 0) return 1.0;
  return fetchableCount / totalSubmissions;
}

/**
 * Calculate median delay: Dm = median(delays) in seconds
 */
export function calculateMedianDelay(delays: number[]): number | null {
  if (delays.length === 0) return null;

  const sorted = [...delays].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  } else {
    return sorted[mid];
  }
}

/**
 * Normalize delay: Dn = 1 / (1 + log(1 + Dm))
 * Maps delay to (0,1], penalizes large delays sub-linearly
 */
export function normalizeDelay(medianDelay: number | null): number {
  if (medianDelay === null || medianDelay <= 0) return 1.0;
  return 1 / (1 + Math.log(1 + medianDelay));
}

/**
 * Sigmoid function: σ(x) = 1 / (1 + e^(-x))
 */
function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

/**
 * Calculate DA health score using weighted sigmoid formula
 * S = σ(wA·A + wD·Dn + wM·(1-M) - b)
 */
export function calculateHealthScore(
  availability: number,
  normalizedDelay: number,
  missingRate: number,
  weights = DEFAULT_WEIGHTS
): number {
  const { wA, wD, wM, b } = weights;
  
  const x = wA * availability + wD * normalizedDelay + wM * (1 - missingRate) - b;
  return sigmoid(x);
}

/**
 * Compute all score components from raw inputs
 */
export function computeScore(inputs: ScoreInputs, weights = DEFAULT_WEIGHTS): ScoreComponents {
  const availability = calculateAvailability(inputs.totalSubmissions, inputs.fetchableCount);
  const medianDelay = calculateMedianDelay(inputs.delays);
  const normalizedDelay = normalizeDelay(medianDelay);
  const missingRate = 1 - availability;
  const healthScore = calculateHealthScore(availability, normalizedDelay, missingRate, weights);

  return {
    availability,
    medianDelay,
    normalizedDelay,
    missingRate,
    healthScore,
  };
}
