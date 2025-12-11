import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Major L2 Networks Configuration
const l2Networks = [
  {
    id: 'optimism-mainnet',
    name: 'Optimism',
    type: 'optimistic',
    da_type: 'L1Log',
    l1_contract_address: '0xFF00000000000000000000000000000000000010',
    sequencer_api: 'https://mainnet.optimism.io'
  },
  {
    id: 'arbitrum-one',
    name: 'Arbitrum One',
    type: 'optimistic',
    da_type: 'L1Log',
    l1_contract_address: '0x4Dbd4fc535Ac27206064B68FfCf827b0A60BAB3f',
    sequencer_api: 'https://arb1.arbitrum.io/rpc'
  },
  {
    id: 'base-mainnet',
    name: 'Base',
    type: 'optimistic',
    da_type: 'L1Log',
    l1_contract_address: '0x49048044D57e1C92A77f79988d21Fa8fAF74E97e',
    sequencer_api: 'https://mainnet.base.org'
  },
  {
    id: 'zksync-era',
    name: 'zkSync Era',
    type: 'zk-rollup',
    da_type: 'L1Log',
    l1_contract_address: '0x32400084C286CF3E17e7B677ea9583e60a000324',
    sequencer_api: 'https://mainnet.era.zksync.io'
  },
  {
    id: 'polygon-zkevm',
    name: 'Polygon zkEVM',
    type: 'zk-rollup',
    da_type: 'L1Log',
    l1_contract_address: '0x5132A183E9F3CB7C848b0AAC5Ae0c4f0491B7aB2',
    sequencer_api: 'https://zkevm-rpc.com'
  },
  {
    id: 'linea-mainnet',
    name: 'Linea',
    type: 'zk-rollup',
    da_type: 'L1Log',
    l1_contract_address: '0xd19d4B5d358258f05D7B411E21A1460D11B0876F',
    sequencer_api: 'https://rpc.linea.build'
  },
  {
    id: 'scroll-mainnet',
    name: 'Scroll',
    type: 'zk-rollup',
    da_type: 'L1Log',
    l1_contract_address: '0xa13BAF47339d63B743e7Da8741db5456DAc1E556',
    sequencer_api: 'https://rpc.scroll.io'
  },
  {
    id: 'starknet-mainnet',
    name: 'Starknet',
    type: 'zk-rollup',
    da_type: 'L1Log',
    l1_contract_address: '0xc662c410C0ECf747543f5bA90660f6ABeBD9C8c4',
    sequencer_api: 'https://starknet-mainnet.public.blastapi.io'
  },
  {
    id: 'blast-mainnet',
    name: 'Blast',
    type: 'optimistic',
    da_type: 'L1Log',
    l1_contract_address: '0x5050F69a9786F081509234F1a7F4684b5E5b76C9',
    sequencer_api: 'https://rpc.blast.io'
  },
  {
    id: 'mode-mainnet',
    name: 'Mode',
    type: 'optimistic',
    da_type: 'L1Log',
    l1_contract_address: '0x8B34b14c7c7123459Cf3076b8Cb929BE097d0C07',
    sequencer_api: 'https://mainnet.mode.network'
  },
  {
    id: 'zora-mainnet',
    name: 'Zora',
    type: 'optimistic',
    da_type: 'L1Log',
    l1_contract_address: '0x1a0ad011913A150f69f6A19DF447A0CfD9551054',
    sequencer_api: 'https://rpc.zora.energy'
  },
  {
    id: 'mantle-mainnet',
    name: 'Mantle',
    type: 'optimistic',
    da_type: 'L1Log',
    l1_contract_address: '0x3c3a81e81dc49A522A592e7622A7E711c06bf354',
    sequencer_api: 'https://rpc.mantle.xyz'
  }
];

async function main() {
  try {
    console.log('🚀 Adding all major L2 networks to database...\n');
    const client = await pool.connect();

    const query = `
      INSERT INTO l2s (id, name, type, da_type, l1_contract_address, last_l1_block_scanned, sequencer_api)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (id) DO UPDATE 
      SET name = EXCLUDED.name,
          type = EXCLUDED.type,
          l1_contract_address = EXCLUDED.l1_contract_address,
          da_type = EXCLUDED.da_type,
          sequencer_api = EXCLUDED.sequencer_api;
    `;

    let added = 0;
    for (const network of l2Networks) {
      try {
        const values = [
          network.id,
          network.name,
          network.type,
          network.da_type,
          network.l1_contract_address,
          0, // last_l1_block_scanned
          network.sequencer_api
        ];

        await client.query(query, values);
        console.log(`✅ ${network.name.padEnd(20)} (${network.type})`);
        added++;
      } catch (err) {
        console.error(`❌ Failed to add ${network.name}:`, err.message);
      }
    }

    console.log(`\n📊 Summary: ${added}/${l2Networks.length} networks configured\n`);

    // Show all L2s
    const res = await client.query('SELECT id, name, type, da_type FROM l2s ORDER BY name');
    console.log('📋 Configured L2 Networks:');
    console.log('─'.repeat(80));
    res.rows.forEach(row => {
      console.log(`${row.name.padEnd(25)} | ${row.id.padEnd(25)} | ${row.type.padEnd(12)} | ${row.da_type}`);
    });
    console.log('─'.repeat(80));

    client.release();
  } catch (err) {
    console.error('❌ Error:', err);
  } finally {
    await pool.end();
  }
}

main();
