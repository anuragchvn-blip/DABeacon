import { securityScanner, RiskLevel } from '../src/security/SecurityScanner.js';

console.log('🔒 Verifying Security Scanner with Statistical Analysis...');

// 1. Train the Anomaly Detector with "normal" traffic
console.log('\n📉 Training Anomaly Detector with 50 normal blocks...');
for (let i = 0; i < 50; i++) {
  // Normal traffic: 10-20 txs per block
  const txCount = 10 + Math.floor(Math.random() * 10); 
  securityScanner.analyzeBlock({ 
    txCount, 
    transactions: [] 
  }, 'test-l2');
}

const testCases = [
  {
    name: 'Safe Block (Normal Volume)',
    block: {
      txCount: 15,
      transactions: [
        { from: '0x123', to: '0x456', value: '1.0' }
      ]
    },
    expectedRisk: RiskLevel.SAFE
  },
  {
    name: 'Anomaly: High Volume (Spike)',
    block: {
      txCount: 100, // Huge spike compared to baseline ~15
      transactions: []
    },
    expectedRisk: RiskLevel.WARNING // Score 30 -> Warning
  },
  {
    name: 'Critical: Malicious Address (Bloom Filter)',
    block: {
      txCount: 15,
      transactions: [
        { from: '0xbadbadbadbadbadbadbadbadbadbadbadbadbad', to: '0x123', value: '0' }
      ]
    },
    expectedRisk: RiskLevel.CRITICAL
  },
  {
    name: 'Anomaly: High Average Value',
    block: {
      txCount: 5,
      transactions: [
        { from: '0x123', to: '0x456', value: '1000.0' }, // Huge value
        { from: '0x123', to: '0x456', value: '1000.0' },
        { from: '0x123', to: '0x456', value: '1000.0' },
        { from: '0x123', to: '0x456', value: '1000.0' },
        { from: '0x123', to: '0x456', value: '1000.0' }
      ]
    },
    expectedRisk: RiskLevel.WARNING // Score 20 -> Warning (if Z-score > 3)
  }
];

let passed = 0;

for (const test of testCases) {
  console.log(`\nTesting: ${test.name}`);
  const result = securityScanner.analyzeBlock(test.block, 'test-l2');
  console.log(`  Expected: ${test.expectedRisk}`);
  console.log(`  Actual:   ${result.riskLevel}`);
  console.log(`  Score:    ${result.score}`);
  console.log(`  Flags:    ${result.flags.join(', ')}`);

  if (result.riskLevel === test.expectedRisk) {
    console.log('  ✅ PASS');
    passed++;
  } else {
    console.log('  ❌ FAIL');
  }
}

console.log(`\nResults: ${passed}/${testCases.length} passed`);

if (passed === testCases.length) {
  process.exit(0);
} else {
  process.exit(1);
}
