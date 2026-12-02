// server/validators/index.js
// Export all validators

const authValidator = require('./authValidator');
const roomValidator = require('./roomValidator');
const bedValidator = require('./bedValidator');
const tenantValidator = require('./tenantValidator');
const contractValidator = require('./contractValidator');
const billingValidator = require('./billingValidator');
const paymentValidator = require('./paymentValidator');

module.exports = {
    ...authValidator,
    ...roomValidator,
    ...bedValidator,
    ...tenantValidator,
    ...contractValidator,
    ...billingValidator,
    ...paymentValidator
};