// server/repositories/index.js
// Export all repositories

const UserRepository = require('./userRepository');
const TenantRepository = require('./tenantRepository');
const RoomRepository = require('./roomRepository');
const BedRepository = require('./bedRepository');
const ContractRepository = require('./contractRepository');
const BillingRepository = require('./billingRepository');
const PaymentRepository = require('./paymentRepository');
const AuditRepository = require('./auditRepository');
const NotificationRepository = require('./notificationRepository');

module.exports = {
    UserRepository,
    TenantRepository,
    RoomRepository,
    BedRepository,
    ContractRepository,
    BillingRepository,
    PaymentRepository,
    AuditRepository,
    NotificationRepository
};
