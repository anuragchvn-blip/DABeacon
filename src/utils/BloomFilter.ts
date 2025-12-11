/**
 * Bloom Filter implementation for efficient probabilistic set membership testing.
 * Uses a Uint32Array for the bitset and double hashing to simulate k hash functions.
 */
export class BloomFilter {
  private size: number;
  private hashes: number;
  private bitset: Uint32Array;

  /**
   * @param expectedItems Expected number of items to store
   * @param falsePositiveRate Desired false positive rate (e.g. 0.01 for 1%)
   */
  constructor(expectedItems: number, falsePositiveRate: number = 0.01) {
    // Optimal size m = -(n * ln(p)) / (ln(2)^2)
    this.size = Math.ceil(-(expectedItems * Math.log(falsePositiveRate)) / (Math.log(2) ** 2));
    
    // Optimal hash functions k = (m/n) * ln(2)
    this.hashes = Math.ceil((this.size / expectedItems) * Math.log(2));
    
    // Create bitset (size is in bits, Uint32Array holds 32 bits per element)
    this.bitset = new Uint32Array(Math.ceil(this.size / 32));
  }

  /**
   * Add an item to the filter
   */
  add(item: string): void {
    const { h1, h2 } = this.getHashPair(item);
    
    for (let i = 0; i < this.hashes; i++) {
      // Double hashing: gi(x) = h1(x) + i * h2(x)
      const pos = (h1 + i * h2) % this.size;
      this.setBit(pos);
    }
  }

  /**
   * Check if an item might be in the set
   */
  has(item: string): boolean {
    const { h1, h2 } = this.getHashPair(item);
    
    for (let i = 0; i < this.hashes; i++) {
      const pos = (h1 + i * h2) % this.size;
      if (!this.testBit(pos)) {
        return false;
      }
    }
    return true;
  }

  private setBit(pos: number): void {
    const index = Math.floor(pos / 32);
    const bit = pos % 32;
    this.bitset[index] |= (1 << bit);
  }

  private testBit(pos: number): boolean {
    const index = Math.floor(pos / 32);
    const bit = pos % 32;
    return (this.bitset[index] & (1 << bit)) !== 0;
  }

  /**
   * FNV-1a hash function variant for double hashing
   */
  private getHashPair(str: string): { h1: number; h2: number } {
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9; // Different seed

    for (let i = 0; i < str.length; i++) {
      h1 ^= str.charCodeAt(i);
      h1 = Math.imul(h1, 0x01000193);
      
      h2 ^= str.charCodeAt(i);
      h2 = Math.imul(h2, 0x01000193);
    }

    // Ensure positive integers
    return { h1: h1 >>> 0, h2: h2 >>> 0 };
  }
}
