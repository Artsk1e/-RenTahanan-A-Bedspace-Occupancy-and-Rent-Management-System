// server/services/billingService.js
// Billing business logic: monthly generation, overdue scanning & 3-month eviction rule (pure ERD + RLS)

const {
    BillingRepository,
    ContractRepository,
    BedRepository,
    NotificationRepository
} = require('../repositories');
const { withRls, resolveTenantIdForUser } = require('../utils/transaction');

class BillingService {
    constructor(pool) {
        this.billingRepo = new BillingRepository(pool);
        this.contractRepo = new ContractRepository(pool);
        this.bedRepo = new BedRepository(pool);
        this.notifRepo = new NotificationRepository(pool);
    }

    async getAll({ limit = 500, offset = 0 } = {}, userContext = {}) {
        return withRls(userContext, (client) =>
            this.billingRepo.findAllWithDetails({ limit, offset }, client)
        );
    }

    async getByTenant(tenantId, { limit = 100, offset = 0 } = {}, userContext = {}) {
        return withRls(userContext, async (client) => {
            if (userContext.role === 'TENANT') {
                const ownTenantId = await resolveTenantIdForUser(client, userContext.userId);
                if (!ownTenantId || ownTenantId !== Number(tenantId)) {
                    throw new Error('Forbidden');
                }
            }
            return this.billingRepo.findByTenantId(tenantId, { limit, offset }, client);
        });
    }

    async getById(statementId, userContext = {}) {
        return withRls(userContext, (client) =>
            this.billingRepo.findById(statementId, client)
        );
    }

    async getOverdue({ limit = 100, offset = 0 } = {}, userContext = {}) {
        return withRls(userContext, (client) =>
            this.billingRepo.findOverdue({ limit, offset }, client)
        );
    }

    async getMonthlyRevenue(month, userContext = {}) {
        return withRls(userContext, (client) =>
            this.billingRepo.getMonthlyRevenue(month, client)
        );
    }

    async generateMonthly(userContext = {}) {
        return withRls(userContext, async (client) => {
            // Use Asia/Manila (UTC+8) calendar date so midnight PHT never drifts into the previous month
            const manilaToday = new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Manila',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).format(new Date());
            const [yearStr, monthStr] = manilaToday.split('-');
            const year = Number(yearStr);
            const monthNum = Number(monthStr);
            const monthIndex = monthNum - 1;
            const billingDate = `${yearStr}-${monthStr}-01`;
            const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();

            // Single set-based round-trip:
            // - Skips contracts that haven't started yet (start_date >= next month)
            // - Skips contracts whose check-in advance_rent_paid already covers this billing month
            //   (e.g., check-in Oct 21 with 2 months advance covers Oct & Nov; first bill is Dec)
            // - Idempotent via NOT EXISTS + ON CONFLICT DO NOTHING (paired with uq_billing_contract_month)
            const res = await client.query(
                `WITH ins AS (
                    INSERT INTO billing_statements (
                        contract_id, tenant_id, billing_date, amount_due, due_date, status
                    )
                    SELECT
                        c.contract_id,
                        c.tenant_id,
                        $1::date,
                        c.monthly_rate,
                        make_date(
                            $2::int,
                            $3::int,
                            LEAST(COALESCE(EXTRACT(DAY FROM c.start_date)::int, 15), $4::int)
                        ),
                        'UNPAID'
                    FROM contracts c
                    WHERE c.status = 'ACTIVE'
                      AND c.start_date < ($1::date + INTERVAL '1 month')::date
                      AND (
                          COALESCE(c.advance_rent_paid, 0) <= 0
                          OR $1::date >= (
                              DATE_TRUNC('month', c.start_date)
                              + (FLOOR(c.advance_rent_paid / NULLIF(c.monthly_rate, 0))::int * INTERVAL '1 month')
                          )::date
                      )
                      AND NOT EXISTS (
                          SELECT 1
                          FROM billing_statements bs
                          WHERE bs.contract_id = c.contract_id
                            AND bs.billing_date >= $1::date
                            AND bs.billing_date < ($1::date + INTERVAL '1 month')::date
                      )
                    ON CONFLICT DO NOTHING
                    RETURNING billing_statement_id, contract_id, tenant_id, billing_date,
                              amount_due, due_date, status, overdue_warning_count,
                              eviction_eligible_date, created_at
                )
                SELECT
                    (SELECT COUNT(*)::int FROM contracts WHERE status = 'ACTIVE') AS total_active,
                    COALESCE((SELECT json_agg(ins ORDER BY ins.billing_statement_id) FROM ins), '[]'::json) AS statements`,
                [billingDate, year, monthNum, lastDay]
            );

            const totalActive = res.rows[0]?.total_active || 0;
            const statements = res.rows[0]?.statements || [];
            const createdCount = statements.length;
            const skipped = Math.max(0, totalActive - createdCount);

            const MONTH_NAMES = [
                'January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'
            ];

            return {
                generated: createdCount,
                createdCount,
                skipped,
                statements,
                billingMonth: `${MONTH_NAMES[monthIndex]} ${year}`
            };
        });
    }

    /**
     * Scan overdue bills (UNPAID/OVERDUE with due_date < CURRENT_DATE):
     * - Marks statement OVERDUE
     * - Increments overdue_warning_count
     * - Sets eviction_eligible_date = COALESCE(eviction_eligible_date, due_date + 3 months)
     * - Flips active contract bed status to OVERDUE
     * - Emits OVERDUE notifications
     * Implemented with set-based SQL (3 queries + 1 notifyRoles) instead of N+1 loops.
     */
    async checkOverdue(userContext = {}) {
        return withRls(userContext, async (client) => {
            const res = await client.query(
                `WITH targets AS (
                    SELECT bs.billing_statement_id,
                           (bs.status = 'UNPAID') AS was_unpaid,
                           c.bed_id,
                           b.bed_code,
                           t.user_id AS tenant_user_id,
                           bs.amount_due
                    FROM billing_statements bs
                    JOIN contracts c ON c.contract_id = bs.contract_id
                    JOIN tenants t ON t.tenant_id = c.tenant_id
                    JOIN beds b ON b.bed_id = c.bed_id
                    WHERE bs.status IN ('UNPAID', 'OVERDUE')
                      AND bs.due_date < CURRENT_DATE
                      AND c.status = 'ACTIVE'
                    FOR UPDATE OF bs
                ),
                updated AS (
                    UPDATE billing_statements bs
                    SET status = 'OVERDUE',
                        overdue_warning_count = bs.overdue_warning_count + 1,
                        eviction_eligible_date = COALESCE(
                            bs.eviction_eligible_date,
                            (bs.due_date + INTERVAL '3 months')::date
                        ),
                        updated_at = NOW()
                    FROM targets tgt
                    WHERE bs.billing_statement_id = tgt.billing_statement_id
                    RETURNING bs.billing_statement_id,
                              bs.overdue_warning_count,
                              bs.eviction_eligible_date,
                              tgt.was_unpaid,
                              tgt.bed_id,
                              tgt.bed_code,
                              tgt.tenant_user_id,
                              tgt.amount_due
                )
                SELECT * FROM updated`
            );

            const rows = res.rows;
            if (rows.length === 0) {
                return { markedCount: 0, warnedCount: 0 };
            }

            let markedCount = 0;
            const bedIdsSet = new Set();
            const bedCodesSet = new Set();
            const notifUserIds = [];
            const notifTitles = [];
            const notifMessages = [];
            const notifStmtIds = [];

            for (const row of rows) {
                if (row.was_unpaid) markedCount += 1;
                bedIdsSet.add(row.bed_id);
                bedCodesSet.add(row.bed_code);
                if (row.tenant_user_id) {
                    const warnNum = row.overdue_warning_count || 1;
                    const evictDate = row.eviction_eligible_date
                        ? ` Eviction-eligible date: ${String(row.eviction_eligible_date).slice(0, 10)}.`
                        : '';
                    notifUserIds.push(row.tenant_user_id);
                    notifTitles.push('Overdue Rent Notice');
                    notifMessages.push(
                        `Statement for Bed ${row.bed_code} (₱${Number(row.amount_due).toFixed(2)}) is OVERDUE. Warning #${warnNum}.${evictDate}`
                    );
                    notifStmtIds.push(row.billing_statement_id);
                }
            }

            const warnedCount = rows.length;
            const uniqueBedIds = [...bedIdsSet];
            const uniqueBedCodes = [...bedCodesSet];

            // Single batch bed update
            await client.query(
                `UPDATE beds
                 SET status = 'OVERDUE', updated_at = NOW()
                 WHERE bed_id = ANY($1::int[]) AND status <> 'OVERDUE'`,
                [uniqueBedIds]
            );

            // Single batch tenant notification insert
            if (notifUserIds.length > 0) {
                await client.query(
                    `INSERT INTO notifications (
                        user_id, title, message, type, is_read, linked_entity_type, linked_entity_id
                     )
                     SELECT u_id, title, msg, 'OVERDUE', FALSE, 'billing_statements', stmt_id
                     FROM UNNEST($1::int[], $2::text[], $3::text[], $4::int[])
                          AS n(u_id, title, msg, stmt_id)`,
                    [notifUserIds, notifTitles, notifMessages, notifStmtIds]
                );
            }

            await this.notifRepo.notifyRoles(
                ['OWNER', 'CARETAKER'],
                {
                    title: 'Overdue Rent Alert',
                    message: `${warnedCount} overdue statement(s) scanned across Beds ${uniqueBedCodes.join(', ')}.`,
                    type: 'OVERDUE',
                    linkedEntityType: 'billing_statements',
                    linkedEntityId: null
                },
                client
            );

            return { markedCount, warnedCount };
        });
    }

    async applyPenalties(userContext = {}, penaltyAmount = 500) {
        return withRls(userContext, async (client) => {
            const res = await client.query(
                `WITH targets AS (
                    SELECT bs.billing_statement_id,
                           bs.amount_due AS previous_due,
                           t.first_name,
                           t.last_name,
                           b.bed_code,
                           r.room_number
                    FROM billing_statements bs
                    JOIN contracts c ON c.contract_id = bs.contract_id
                    JOIN tenants t ON t.tenant_id = c.tenant_id
                    JOIN beds b ON b.bed_id = c.bed_id
                    JOIN rooms r ON r.room_id = b.room_id
                    WHERE bs.status IN ('UNPAID', 'OVERDUE')
                      AND bs.due_date < CURRENT_DATE
                      AND c.status = 'ACTIVE'
                    FOR UPDATE OF bs
                )
                UPDATE billing_statements bs
                SET status = 'OVERDUE',
                    amount_due = bs.amount_due + $1::numeric,
                    updated_at = NOW()
                FROM targets tgt
                WHERE bs.billing_statement_id = tgt.billing_statement_id
                RETURNING bs.billing_statement_id AS "statementId",
                          (tgt.first_name || ' ' || tgt.last_name) AS "tenantName",
                          tgt.bed_code AS "bedCode",
                          tgt.room_number AS "roomNumber",
                          tgt.previous_due AS "previousDue",
                          $1::numeric AS "penaltyAdded",
                          bs.amount_due AS "newDue"`,
                [penaltyAmount]
            );

            return { penalized: res.rows.length, details: res.rows };
        });
    }
}

module.exports = BillingService;
