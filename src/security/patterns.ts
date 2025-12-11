/**
 * Regex patterns for security scanning
 */
export const SecurityPatterns = {
  // Function signatures known to be malicious or risky
  MALICIOUS_SIGNATURES: [
    /^0xbad0/, // Example malicious signature
    /^0xdead/, // Example dead signature
  ],
  
  // High risk function selectors (e.g. setOwner, selfDestruct)
  // These are just examples, in a real system these would be more comprehensive
  RISKY_SELECTORS: [
    '0x8da5cb5b', // owner()
    '0xf2fde38b', // transferOwnership(address)
    '0x41c0e1b5', // kill()
  ],

  // Pattern for private keys or secrets accidentally leaked in data
  LEAKED_KEY: /0x[a-fA-F0-9]{64}/,
};
