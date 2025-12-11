import { ethers } from 'ethers';
import dotenv from 'dotenv';
dotenv.config();
async function main() {
    const rpcUrl = process.env.L1_RPC_URL;
    if (!rpcUrl) {
        console.error('❌ L1_RPC_URL not found in .env');
        process.exit(1);
    }
    console.log('🔌 Connecting to Ethereum Mainnet...');
    console.log(`   URL: ${rpcUrl}`);
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    try {
        const network = await provider.getNetwork();
        console.log(`✅ Connected to ${network.name} (Chain ID: ${network.chainId})`);
        let lastBlockNum = await provider.getBlockNumber();
        console.log(`🧱 Current Block: ${lastBlockNum}`);
        console.log('👀 Watching for new blocks... (Press Ctrl+C to stop)');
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
                            console.log(`\n🚀 NEW BLOCK #${i}`);
                            console.log(`   ├── Time: ${blockTime.toLocaleTimeString()} (${lag}s ago)`);
                            console.log(`   ├── Hash: ${block.hash.substring(0, 10)}...`);
                            console.log(`   ├── Tx Count: ${block.prefetchedTransactions.length}`);
                            console.log(`   └── Gas Used: ${block.gasUsed.toString()} / ${block.gasLimit.toString()}`);
                            // Show a few sample transactions
                            if (block.prefetchedTransactions.length > 0) {
                                console.log('   Sample Transactions:');
                                block.prefetchedTransactions.slice(0, 3).forEach((tx) => {
                                    const val = ethers.formatEther(tx.value);
                                    console.log(`     - ${tx.hash.substring(0, 10)}... : ${val} ETH -> ${tx.to ? tx.to.substring(0, 10) + '...' : 'Contract Creation'}`);
                                });
                            }
                        }
                    }
                    lastBlockNum = currentBlockNum;
                }
            }
            catch (err) {
                console.error('Error fetching block:', err);
            }
        }, 4000); // Check every 4 seconds (Ethereum block time is ~12s)
    }
    catch (error) {
        console.error('❌ Failed to connect:', error);
    }
}
main();
