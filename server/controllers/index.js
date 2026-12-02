// server/controllers/index.js
// Export all controllers

const authController = require('./authController');
const roomController = require('./roomController');
const bedController = require('./bedController');
const tenantController = require('./tenantController');
const contractController = require('./contractController');
const billingController = require('./billingController');
const paymentController = require('./paymentController');

module.exports = {
    authController,
    roomController,
    bedController,
    tenantController,
    contractController,
    billingController,
    paymentController
};