// server/services/index.js
// Export all services

const AuthService = require('./authService');
const RoomService = require('./roomService');
const BedService = require('./bedService');
const TenantService = require('./tenantService');
const ContractService = require('./contractService');
const BillingService = require('./billingService');
const PaymentService = require('./paymentService');

module.exports = {
    AuthService,
    RoomService,
    BedService,
    TenantService,
    ContractService,
    BillingService,
    PaymentService
};