import { PriorityQueue } from '../src/utils/PriorityQueue.js';

console.log('Testing PriorityQueue...');

const pq = new PriorityQueue<number>((a, b) => a - b); // Max heap

pq.enqueue(10);
pq.enqueue(30);
pq.enqueue(20);
pq.enqueue(5);

console.log('Enqueued: 10, 30, 20, 5');

const r1 = pq.dequeue();
console.log(`Dequeue 1: ${r1} (Expected 30)`);

const r2 = pq.dequeue();
console.log(`Dequeue 2: ${r2} (Expected 20)`);

const r3 = pq.dequeue();
console.log(`Dequeue 3: ${r3} (Expected 10)`);

const r4 = pq.dequeue();
console.log(`Dequeue 4: ${r4} (Expected 5)`);

if (r1 === 30 && r2 === 20 && r3 === 10 && r4 === 5) {
    console.log('✅ PriorityQueue Test Passed');
    process.exit(0);
} else {
    console.log('❌ PriorityQueue Test Failed');
    process.exit(1);
}
