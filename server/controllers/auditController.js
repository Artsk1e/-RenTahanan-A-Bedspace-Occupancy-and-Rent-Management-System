// server/controllers/auditController.js
// Audit & reporting HTTP handlers

const pool = require('../config/db');
const AuditService = require('../services/auditService');
const { validateTenantId } = require('../validators/tenantValidator');

const auditService = new AuditService(pool);

/**
 * Parse and normalize audit log filters from query params.
 */
function parseFilters(query) {
    return {
        startDate: query.startDate || undefined,
        endDate: query.endDate || undefined,
        entityType: query.entityType || undefined,
        action: query.action || undefined,
        userId: query.userId ? parseInt(query.userId) : undefined,
        limit: query.limit ? parseInt(query.limit) : 50,
        offset: query.offset ? parseInt(query.offset) : 0
    };
}

async function getLogs(req, res) {
    try {
        const result = await auditService.getLogs(parseFilters(req.query), req.user);
        res.json(result);
    } catch (error) {
        if (error.message.startsWith('Invalid')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function exportLogs(req, res) {
    try {
        const filters = parseFilters(req.query);
        const format = (req.query.format || 'csv').toLowerCase();

        if (!['csv', 'pdf'].includes(format)) {
            return res.status(400).json({ error: 'Invalid format. Must be csv or pdf.' });
        }
        const stamp = new Date().toISOString().slice(0, 10);

        if (format === 'csv') {
            const csv = await auditService.exportLogsCsv(filters, req.user);
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="audit_logs_${stamp}.csv"`);
            return res.send(csv);
        }

        const pdf = await auditService.exportLogsPdf(filters, req.user);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="audit_logs_${stamp}.pdf"`);
        return res.send(pdf);
    } catch (error) {
        if (error.message.startsWith('Invalid')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function getMonthlyReport(req, res) {
    try {
        const month = req.query.month; // optional YYYY-MM
        const report = await auditService.getMonthlyReport(month, req.user);
        res.json(report);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getTenantStatement(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const { role, userId } = req.user;
        const isStaff = role !== 'TENANT';

        // TENANT may only access their own statement
        if (!isStaff) {
            const ownProfile = await auditService.getTenantIdByUserId(userId, { userId, role });
            if (!ownProfile || ownProfile !== tenantId) {
                return res.status(403).json({ error: 'Cannot view other tenant statements' });
            }
        }

        const statement = await auditService.getTenantStatement(tenantId, { userId, role });
        res.json(statement);
    } catch (error) {
        if (error.message === 'Tenant not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function exportTenantStatement(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const { role, userId } = req.user;
        const isStaff = role !== 'TENANT';
        const format = (req.query.format || 'csv').toLowerCase();

        if (!['csv', 'pdf'].includes(format)) {
            return res.status(400).json({ error: 'Invalid format. Must be csv or pdf.' });
        }

        // TENANT may only export their own statement
        if (!isStaff) {
            const ownProfile = await auditService.getTenantIdByUserId(userId, { userId, role });
            if (!ownProfile || ownProfile !== tenantId) {
                return res.status(403).json({ error: 'Cannot export other tenant statements' });
            }
        }

        const ctx = { userId, role };
        const stamp = new Date().toISOString().slice(0, 10);
        if (format === 'csv') {
            const csv = await auditService.exportTenantStatementCsv(tenantId, ctx);
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="tenant_statement_${tenantId}_${stamp}.csv"`);
            return res.send(csv);
        }

        const pdf = await auditService.exportTenantStatementPdf(tenantId, ctx);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="tenant_statement_${tenantId}_${stamp}.pdf"`);
        return res.send(pdf);
    } catch (error) {
        if (error.message === 'Tenant not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

module.exports = {
    getLogs,
    exportLogs,
    getMonthlyReport,
    getTenantStatement,
    exportTenantStatement,
    validateTenantId
};