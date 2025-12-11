import { ethers } from 'ethers';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';

dotenv.config();

const PORT = 8080;

async function main() {
    const rpcUrl = process.env.L1_RPC_URL;
    if (!rpcUrl) {
        console.error('❌ L1_RPC_URL not found in .env');
        process.exit(1);
    }

    // Start WebSocket Server
    const wss = new WebSocketServer({ port: PORT });
    console.log(`📡 WebSocket Server started on port ${PORT}`);

    const clients = new Set();

    wss.on('connection', (ws) => {
        console.log('Client connected');
        clients.add(ws);

        ws.send(JSON.stringify({ type: 'status', message: 'Connected to DABeacon L1 Stream' }));

        ws.on('close', () => {
            console.log('Client disconnected');
            clients.delete(ws);
        });
    });

    // Broadcast helper
    const broadcast = (data) => {
        const msg = JSON.stringify(data);
        clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(msg);
            }
        });
    };

    console.log('🔌 Connecting to Ethereum Mainnet...');
    const provider = new ethers.JsonRpcProvider(rpcUrl);

    try {
        const network = await provider.getNetwork();
        console.log(`✅ Connected to ${network.name} (Chain ID: ${network.chainId})`);
        
        let lastBlockNum = await provider.getBlockNumber();
        console.log(`🧱 Current Block: ${lastBlockNum}`);
        console.log('👀 Watching for new blocks...');

        // Poll for new blocks
        setInterval(async () => {
            try {
                const currentBlockNum = await provider.getBlockNumber();
                
                if (currentBlockNum > lastBlockNum) {
                    // Fetch full block details for the new blocks
                    for (let i = lastBlockNum + 1; i <= currentBlockNum; i++) {
                        const block = await provider.getBlock(i, true); // true = include transactions
                        if (block) {
                            const now = new Date();
                            const blockTime = new Date(block.timestamp * 1000);
                            const lag = Math.floor((now.getTime() - blockTime.getTime()) / 1000);
                            
                            const blockData = {
                                number: block.number,
                                hash: block.hash,
                                timestamp: block.timestamp,
                                time: blockTime.toLocaleTimeString(),
                                lag,
                                txCount: block.prefetchedTransactions.length,
                                gasUsed: block.gasUsed.toString(),
                                gasLimit: block.gasLimit.toString(),
                                baseFeePerGas: block.baseFeePerGas ? ethers.formatUnits(block.baseFeePerGas, 'gwei') : null,
                                transactions: block.prefetchedTransactions.slice(0, 10).map((tx) => ({
                                    hash: tx.hash,
                                    from: tx.from,
                                    to: tx.to,
                                    value: ethers.formatEther(tx.value),
                                }))
                            };

                            console.log(`🚀 Broadcast Block #${i} (${blockData.txCount} txs)`);
                            broadcast({ type: 'block', data: blockData });
                        }
                    }
                    lastBlockNum = currentBlockNum;
                }
            } catch (err) {
                console.error('Error fetching block:', err);
            }
        }, 4000); 

    } catch (error) {
        console.error('❌ Failed to connect:', error);
    }
}

main();
