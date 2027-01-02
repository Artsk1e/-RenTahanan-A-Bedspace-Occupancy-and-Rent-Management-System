// server/services/index.js
// Export all services

const RoomService = require('./roomService');
const BedService = require('./bedService');
const TenantService = require('./tenantService');
const ContractService = require('./contractService');
const BillingService = require('./billingService');
const PaymentService = require('./paymentService');

module.exports = {
    RoomService,
    BedService,
    TenantService,
    ContractService,
    BillingService,
    PaymentService
};