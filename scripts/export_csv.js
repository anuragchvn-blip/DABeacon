"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const pg_1 = require("pg");
const fs = __importStar(require("fs"));
function parseArgs() {
    const args = process.argv.slice(2);
    const options = {};
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--l2_id' && args[i + 1]) {
            options.l2_id = args[i + 1];
            i++;
        }
        else if (args[i] === '--from' && args[i + 1]) {
            options.from = args[i + 1];
            i++;
        }
        else if (args[i] === '--to' && args[i + 1]) {
            options.to = args[i + 1];
            i++;
        }
        else if (args[i] === '--output' && args[i + 1]) {
            options.output = args[i + 1];
            i++;
        }
    }
    if (!options.l2_id || !options.output) {
        console.error('Usage: npm run export -- --l2_id <id> --output <file> [--from <date>] [--to <date>]');
        process.exit(1);
    }
    return options;
}
async function exportCSV(options) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
        console.error('DATABASE_URL environment variable is required');
        process.exit(1);
    }
    const pool = new pg_1.Pool({ connectionString });
    try {
        console.log(`Exporting submissions for L2: ${options.l2_id}`);
        // Build query
        let query = 'SELECT * FROM submissions WHERE l2_id = $1';
        const params = [options.l2_id];
        if (options.from) {
            params.push(new Date(options.from));
            query += ` AND published_at_l2 >= $${params.length}`;
        }
        if (options.to) {
            params.push(new Date(options.to));
            query += ` AND published_at_l2 <= $${params.length}`;
        }
        query += ' ORDER BY published_at_l2 DESC';
        const result = await pool.query(query, params);
        const submissions = result.rows;
        console.log(`Found ${submissions.length} submissions`);
        // Generate CSV
        const headers = [
            'id',
            'l2_id',
            'batch_seq',
            'published_at_l2',
            'posted_at_l1',
            'da_reference',
            'da_fetchable',
            'da_verified',
            'tx_count',
            'byte_size',
            'inserted_at',
        ];
        let csv = headers.join(',') + '\n';
        for (const sub of submissions) {
            const row = [
                sub.id,
                sub.l2_id,
                sub.batch_seq,
                new Date(sub.published_at_l2).toISOString(),
                sub.posted_at_l1 ? new Date(sub.posted_at_l1).toISOString() : '',
                sub.da_reference,
                sub.da_fetchable?.toString() || '',
                sub.da_verified?.toString() || '',
                sub.tx_count?.toString() || '',
                sub.byte_size?.toString() || '',
                new Date(sub.inserted_at).toISOString(),
            ];
            csv += row.join(',') + '\n';
        }
        // Write to file
        fs.writeFileSync(options.output, csv);
        console.log(`✓ Exported to ${options.output}`);
    }
    catch (error) {
        console.error('Export failed:', error);
        process.exit(1);
    }
    finally {
        await pool.end();
    }
}
const options = parseArgs();
exportCSV(options);
//# sourceMappingURL=export_csv.js.map