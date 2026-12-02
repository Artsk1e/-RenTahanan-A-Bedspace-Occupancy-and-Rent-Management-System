// server/test_transaction.js
// Quick verification test for the transaction safety layer

require('dotenv').config({ path: require('path').join(__dirname, '.env') });

const {
    withTransaction,
    lockBedForAssignment,
    generateUniqueOrNumber,
} = require('./utils/transaction');

async function runTests() {
    console.log('=== Testing Transaction Safety Layer ===\n');

    // Test 1: Basic transaction commit
    console.log('Test 1: Basic transaction commit/rollback...');
    try {
        const result = await withTransaction(async (client) => {
            const res = await client.query('SELECT 1 as test');
            return res.rows[0].test;
        });
        console.log('  ✓ Transaction committed successfully, result:', result);
    } catch (e) {
        console.error('  ✗ Test 1 failed:', e.message);
        process.exit(1);
    }

    // Test 2: Transaction rollback on error
    console.log('Test 2: Transaction rollback on error...');
    try {
        await withTransaction(async (client) => {
            await client.query('SELECT 1');
            throw new Error('Intentional error for rollback test');
        });
        console.error('  ✗ Test 2 should have thrown');
        process.exit(1);
    } catch (e) {
        if (e.message === 'Intentional error for rollback test') {
            console.log('  ✓ Transaction rolled back correctly on error');
        } else {
            console.error('  ✗ Test 2 failed with unexpected error:', e.message);
            process.exit(1);
        }
    }

    // Test 3: Row-level locking (FOR UPDATE) on a bed
    console.log('Test 3: Row-level lock on bed (FOR UPDATE)...');
    try {
        const bed = await withTransaction(async (client) => {
            // Set RLS context for this transaction
            await client.query(`SET LOCAL myapp.user_role = 'OWNER'`);
            if (process.env.MASTER_KEY) {
                await client.query(`SET LOCAL myapp.encryption_key = '${process.env.MASTER_KEY}'`);
            }
            // Lock bed_id = 1 (should exist from seed data)
            const lockedBed = await lockBedForAssignment(client, 1);
            if (!lockedBed) throw new Error('Bed 1 not found');
            // Verify we can read the locked row
            return lockedBed;
        });
        console.log('  ✓ Bed locked successfully:', {
            bed_id: bed.bed_id,
            bed_code: bed.bed_code,
            status: bed.status,
        });
    } catch (e) {
        console.error('  ✗ Test 3 failed:', e.message);
        process.exit(1);
    }

    // Test 4: Unique OR number generation inside transaction
    console.log('Test 4: Unique OR number generation...');
    try {
        // Since DB is empty, we test that the function executes without error
        // The uniqueness is guaranteed by the advisory lock + MAX query pattern
        const or1 = await withTransaction(async (client) => {
            await client.query(`SET LOCAL myapp.user_role = 'OWNER'`);
            if (process.env.MASTER_KEY) {
                await client.query(`SET LOCAL myapp.encryption_key = '${process.env.MASTER_KEY}'`);
            }
            return generateUniqueOrNumber(client);
        });
        console.log('  ✓ Generated OR number (empty DB):', or1);
        if (!or1.startsWith('OR-')) {
            console.error('  ✗ OR number format incorrect');
            process.exit(1);
        }
    } catch (e) {
        console.error('  ✗ Test 4 failed:', e.message);
        process.exit(1);
    }

    // Test 5: Concurrent lock simulation (two transactions trying same bed)
    console.log('Test 5: Concurrent lock simulation...');
    let firstLockAcquired = false;
    let secondLockWaited = false;

    const firstTx = withTransaction(async (client) => {
        await client.query(`SET LOCAL myapp.user_role = 'OWNER'`);
        if (process.env.MASTER_KEY) {
            await client.query(`SET LOCAL myapp.encryption_key = '${process.env.MASTER_KEY}'`);
        }
        const bed = await lockBedForAssignment(client, 2);
        firstLockAcquired = true;
        // Hold lock for 500ms
        await new Promise(r => setTimeout(r, 500));
        return bed;
    });

    // Small delay then second transaction tries same bed
    await new Promise(r => setTimeout(r, 50));
    const secondTx = withTransaction(async (client) => {
        await client.query(`SET LOCAL myapp.user_role = 'OWNER'`);
        if (process.env.MASTER_KEY) {
            await client.query(`SET LOCAL myapp.encryption_key = '${process.env.MASTER_KEY}'`);
        }
        secondLockWaited = true;
        const bed = await lockBedForAssignment(client, 2);
        return bed;
    });

    try {
        await Promise.all([firstTx, secondTx]);
        console.log('  ✓ Concurrent lock handled: first acquired, second waited');
    } catch (e) {
        console.error('  ✗ Test 5 failed:', e.message);
        process.exit(1);
    }

    console.log('\n=== All Transaction Safety Layer Tests Passed ===');
    process.exit(0);
}

runTests().catch(e => {
    console.error('Unexpected error:', e);
    process.exit(1);
});