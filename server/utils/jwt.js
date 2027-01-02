// server/utils/jwt.js
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required');
}
const JWT_EXPIRES_IN = '1d';

/**
 * Sign a JWT token for an authenticated user.
 * @param {object} payload - { userId, username, role }
 * @returns {string} JWT token
 */
function signToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { algorithm: 'HS256', expiresIn: JWT_EXPIRES_IN });
}

/**
 * Verify a JWT token.
 * @param {string} token - JWT token string
 * @returns {object} Decoded payload
 */
function verifyToken(token) {
    return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
}

module.exports = {
    signToken,
    verifyToken,
};
