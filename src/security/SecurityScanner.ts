import { Blacklist } from './blacklist.js';
import { SecurityPatterns } from './patterns.js';
import { BloomFilter } from '../utils/BloomFilter.js';
import { AnomalyDetector } from '../utils/AnomalyDetector.js';

export enum RiskLevel {
  SAFE = 'SAFE',
  WARNING = 'WARNING',
  CRITICAL = 'CRITICAL'
}

export interface SecurityAnalysis {
  riskLevel: RiskLevel;
  flags: string[];
  score: number; // 0-100, higher is riskier
}

export class SecurityScanner {
  private blacklistFilter: BloomFilter;
  // Detectors per L2 for transaction counts
  private txCountDetectors: Map<string, AnomalyDetector> = new Map();
  // Detectors per L2 for average transaction value
  private txValueDetectors: Map<string, AnomalyDetector> = new Map();

  constructor() {
    // Initialize Bloom Filter with expected size and false positive rate from env
    const bloomSize = parseInt(process.env.SECURITY_BLOOM_SIZE || '1000000');
    const bloomErrorRate = parseFloat(process.env.SECURITY_BLOOM_ERROR_RATE || '0.01');
    this.blacklistFilter = new BloomFilter(bloomSize, bloomErrorRate);
    
    // Load blacklist into filter
    for (const address of Blacklist) {
      this.blacklistFilter.add(address.toLowerCase());
    }
  }

  public analyzeBlock(block: any, l2Id: string = 'global'): SecurityAnalysis {
    const flags: string[] = [];
    let score = 0;
    
    const anomalyWindow = parseInt(process.env.SECURITY_ANOMALY_WINDOW || '100');
    const zScoreThreshold = parseFloat(process.env.SECURITY_Z_SCORE_THRESHOLD || '3');

    // Get or create detectors for this L2
    if (!this.txCountDetectors.has(l2Id)) {
        this.txCountDetectors.set(l2Id, new AnomalyDetector(anomalyWindow));
    }
    if (!this.txValueDetectors.has(l2Id)) {
        this.txValueDetectors.set(l2Id, new AnomalyDetector(anomalyWindow));
    }

    const countDetector = this.txCountDetectors.get(l2Id)!;
    const valueDetector = this.txValueDetectors.get(l2Id)!;

    // 1. Check for high transaction volume (Statistical Anomaly)
    // Update stats first
    countDetector.update(block.txCount);
    const countZScore = countDetector.getZScore(block.txCount);

    if (countZScore > zScoreThreshold) { // > 3 Sigma (99.7% anomaly)
        score += 30;
        flags.push(`Anomaly: High transaction volume (Z-Score: ${countZScore.toFixed(2)})`);
    }

    // 2. Check for empty blocks
    if (block.txCount === 0) {
        flags.push('Info: Empty block');
    }

    // 3. Analyze transactions
    if (block.transactions) {
      let totalValue = 0;
      
      for (const tx of block.transactions) {
        // Check blacklist using Bloom Filter
        if (this.isBlacklisted(tx.from) || this.isBlacklisted(tx.to)) {
          flags.push(`CRITICAL: Interaction with blacklisted address (Bloom Match)`);
          score += 100; // Immediate critical
        }

        const val = tx.value ? parseFloat(tx.value) : 0;
        totalValue += val;

        // Check data/input for malicious patterns
        if (tx.data) {
            if (SecurityPatterns.LEAKED_KEY.test(tx.data)) {
                flags.push('CRITICAL: Potential private key leak in transaction data');
                score += 100;
            }
            
            for (const sig of SecurityPatterns.MALICIOUS_SIGNATURES) {
                if (sig.test(tx.data)) {
                    flags.push('CRITICAL: Malicious function signature detected');
                    score += 80;
                }
            }
        }
      }

      // Check average value anomaly
      if (block.txCount > 0) {
          const avgValue = totalValue / block.txCount;
          valueDetector.update(avgValue);
          const valZScore = valueDetector.getZScore(avgValue);
          
          if (valZScore > zScoreThreshold) {
              flags.push(`Anomaly: High average transaction value (Z-Score: ${valZScore.toFixed(2)})`);
              score += 30;
          }
      }
    }

    // Determine risk level
    let riskLevel = RiskLevel.SAFE;
    if (score >= 80) {
      riskLevel = RiskLevel.CRITICAL;
    } else if (score >= 30) {
      riskLevel = RiskLevel.WARNING;
    }

    return {
      riskLevel,
      flags,
      score
    };
  }

  private isBlacklisted(address: string): boolean {
    if (!address) return false;
    return this.blacklistFilter.has(address.toLowerCase());
  }
}

export const securityScanner = new SecurityScanner();
