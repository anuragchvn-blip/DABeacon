/**
 * Blacklisted addresses known for malicious activity
 */
export const Blacklist = new Set([
  '0x0000000000000000000000000000000000000000', // Null address
  '0xbadbadbadbadbadbadbadbadbadbadbadbadbad',  // Known malicious
  '0x1234567890123456789012345678901234567890', // Example phisher
  // Add more addresses as needed
]);
