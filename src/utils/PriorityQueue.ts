/**
 * Generic Priority Queue implementation using a binary heap.
 * Allows custom comparator for flexibility.
 */
export class PriorityQueue<T> {
  private heap: T[] = [];
  private comparator: (a: T, b: T) => number;

  /**
   * @param comparator Function that returns > 0 if a > b (higher priority)
   */
  constructor(comparator: (a: T, b: T) => number) {
    this.comparator = comparator;
  }

  /**
   * Add item to the queue
   */
  enqueue(item: T): void {
    this.heap.push(item);
    this.bubbleUp(this.heap.length - 1);
  }

  /**
   * Remove and return the highest priority item
   */
  dequeue(): T | undefined {
    if (this.heap.length === 0) return undefined;
    
    const root = this.heap[0];
    const last = this.heap.pop();
    
    if (this.heap.length > 0 && last !== undefined) {
      this.heap[0] = last;
      this.bubbleDown(0);
    }
    
    return root;
  }

  peek(): T | undefined {
    return this.heap[0];
  }

  get length(): number {
    return this.heap.length;
  }

  private bubbleUp(index: number): void {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      if (this.comparator(this.heap[index], this.heap[parentIndex]) <= 0) {
        break;
      }
      this.swap(index, parentIndex);
      index = parentIndex;
    }
  }

  private bubbleDown(index: number): void {
    while (true) {
      let swapIndex = -1;
      const leftChild = 2 * index + 1;
      const rightChild = 2 * index + 2;
      const length = this.heap.length;

      if (leftChild < length) {
        if (this.comparator(this.heap[leftChild], this.heap[index]) > 0) {
          swapIndex = leftChild;
        }
      }

      if (rightChild < length) {
        if (this.comparator(this.heap[rightChild], swapIndex === -1 ? this.heap[index] : this.heap[swapIndex]) > 0) {
          swapIndex = rightChild;
        }
      }

      if (swapIndex === -1) break;

      this.swap(index, swapIndex);
      index = swapIndex;
    }
  }

  private swap(i: number, j: number): void {
    const temp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = temp;
  }
}
