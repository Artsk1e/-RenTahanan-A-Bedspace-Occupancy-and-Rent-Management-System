// server/test_auth.js
// Verification test for Auth & RBAC module using native http or mock req/res

require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const { authenticateToken, requireRole } = require('./middleware/auth');
const { signToken } = require('./utils/jwt');

async function runTests() {
    console.log('=== Testing Authentication & RBAC Module ===\n');

    // Test 1: JWT sign and verify
    console.log('Test 1: JWT sign and verify roundtrip...');
    try {
        const payload = { userId: 1, username: 'admin', role: 'OWNER' };
        const token = signToken(payload);
        const { verifyToken } = require('./utils/jwt');
        const decoded = verifyToken(token);
        if (decoded.userId === 1 && decoded.role === 'OWNER') {
            console.log('  ✓ JWT sign/verify passed');
        } else {
            throw new Error('Payload mismatch');
        }
    } catch (e) {
        console.error('  ✗ Test 1 failed:', e.message);
        process.exit(1);
    }

    // Test 2: RBAC middleware check
    console.log('Test 2: RBAC role gating middleware...');
    try {
        const reqTenant = { user: { userId: 2, role: 'TENANT' } };
        const resMock = {
            status(code) {
                this.statusCode = code;
                return this;
            },
            json(body) {
                this.body = body;
                return this;
            }
        };

        let nextCalled = false;
        const next = () => { nextCalled = true; };

        // Try tenant on owner-only route
        const ownerGuard = requireRole('OWNER');
        ownerGuard(reqTenant, resMock, next);

        if (resMock.statusCode === 403 && !nextCalled) {
            console.log('  ✓ RBAC correctly blocked TENANT from OWNER route');
        } else {
            throw new Error('Should have blocked tenant');
        }

        // Try owner on owner-only route
        const reqOwner = { user: { userId: 1, role: 'OWNER' } };
        let nextCalledOwner = false;
        ownerGuard(reqOwner, resMock, () => { nextCalledOwner = true; });

        if (nextCalledOwner) {
            console.log('  ✓ RBAC correctly allowed OWNER');
        } else {
            throw new Error('Should have allowed owner');
        }
    } catch (e) {
        console.error('  ✗ Test 2 failed:', e.message);
        process.exit(1);
    }

    console.log('\n=== All Authentication & RBAC Tests Passed ===');
    process.exit(0);
}

runTests().catch(e => {
    console.error('Unexpected error:', e);
    process.exit(1);
});
