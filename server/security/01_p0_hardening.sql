-- ========================================================
-- RenTahanan Supabase Security Hardening — Priority 0
-- RUN THIS FIRST in Supabase SQL Editor
-- Project: hseedaysdtldwisgkcok
-- ========================================================

-- ------------------------------------------------------------------
-- 1. CREATE LEAST-PRIVILEGE APPLICATION ROLES
-- ------------------------------------------------------------------
DROP ROLE IF EXISTS rentahanan_app;
DROP ROLE IF EXISTS rentahanan_readonly;
DROP ROLE IF EXISTS rentahanan_migrate;

CREATE ROLE rentahanan_app NOINHERIT LOGIN PASSWORD 'KUK0KUKOiGoUkHnzE1N6P4yxkem2qtO5';
CREATE ROLE rentahanan_readonly NOINHERIT LOGIN PASSWORD 'READONLY_KUK0KUKOiGoUkHnzE1N6P4yxkem2qtO5';
CREATE ROLE rentahanan_migrate NOINHERIT LOGIN PASSWORD 'MIGRATE_KUK0KUKOiGoUkHnzE1N6P4yxkem2qtO5';

REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;

GRANT USAGE ON SCHEMA public TO rentahanan_app, rentahanan_readonly, rentahanan_migrate;

-- ------------------------------------------------------------------
-- 2. TABLE GRANTS FOR rentahanan_app (LEAST PRIVILEGE DML)
-- ------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON
    users, rooms, beds, tenants, contracts,
    billing_statements, payments, activity_logs, notifications
TO rentahanan_app;

GRANT SELECT ON ALL TABLES IN SCHEMA public TO rentahanan_readonly;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO rentahanan_migrate;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO rentahanan_migrate;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO rentahanan_migrate;
GRANT CREATE ON SCHEMA public TO rentahanan_migrate;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO rentahanan_app;

-- ------------------------------------------------------------------
-- 3. ENABLE ROW LEVEL SECURITY (RLS) ON ALL CORE TABLES
-- ------------------------------------------------------------------
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE beds ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

ALTER TABLE users FORCE ROW LEVEL SECURITY;
ALTER TABLE rooms FORCE ROW LEVEL SECURITY;
ALTER TABLE beds FORCE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
ALTER TABLE contracts FORCE ROW LEVEL SECURITY;
ALTER TABLE billing_statements FORCE ROW LEVEL SECURITY;
ALTER TABLE payments FORCE ROW LEVEL SECURITY;
ALTER TABLE activity_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE notifications FORCE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------
-- 4. HELPER FUNCTIONS
-- ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION current_app_role() RETURNS TEXT AS $$
BEGIN
    RETURN COALESCE(NULLIF(current_setting('myapp.user_role', TRUE), ''), 'ANONYMOUS');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION current_app_user_id() RETURNS INT AS $$
BEGIN
    RETURN NULLIF(current_setting('myapp.user_id', TRUE), '')::INT;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute on helper functions to app role (required for RLS policies)
GRANT EXECUTE ON FUNCTION current_app_role() TO rentahanan_app;
GRANT EXECUTE ON FUNCTION current_app_user_id() TO rentahanan_app;

-- ------------------------------------------------------------------
-- 5. RLS POLICIES — USERS
-- ------------------------------------------------------------------
DROP POLICY IF EXISTS users_all ON users;
CREATE POLICY users_all ON users
    FOR ALL USING (current_app_role() IN ('OWNER', 'CARETAKER'))
    WITH CHECK (current_app_role() IN ('OWNER', 'CARETAKER'));

DROP POLICY IF EXISTS users_self ON users;
CREATE POLICY users_self ON users
    FOR SELECT USING (user_id = current_app_user_id());

-- ------------------------------------------------------------------
-- 6. RLS POLICIES — ROOMS
-- ------------------------------------------------------------------
DROP POLICY IF EXISTS rooms_read ON rooms;
CREATE POLICY rooms_read ON rooms
    FOR SELECT USING (status = 'ACTIVE' AND current_app_role() != 'ANONYMOUS');

DROP POLICY IF EXISTS rooms_manage ON rooms;
CREATE POLICY rooms_manage ON rooms
    FOR ALL USING (current_app_role() IN ('OWNER', 'CARETAKER'))
    WITH CHECK (current_app_role() IN ('OWNER', 'CARETAKER'));

-- ------------------------------------------------------------------
-- 7. RLS POLICIES — BEDS
-- ------------------------------------------------------------------
DROP POLICY IF EXISTS beds_read ON beds;
CREATE POLICY beds_read ON beds
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM rooms r WHERE r.room_id = beds.room_id AND r.status = 'ACTIVE')
        AND current_app_role() != 'ANONYMOUS'
    );

DROP POLICY IF EXISTS beds_manage ON beds;
CREATE POLICY beds_manage ON beds
    FOR ALL USING (current_app_role() IN ('OWNER', 'CARETAKER'))
    WITH CHECK (current_app_role() IN ('OWNER', 'CARETAKER'));

-- ------------------------------------------------------------------
-- 8. RLS POLICIES — TENANTS
-- ------------------------------------------------------------------
DROP POLICY IF EXISTS tenants_staff ON tenants;
CREATE POLICY tenants_staff ON tenants
    FOR ALL USING (current_app_role() IN ('OWNER', 'CARETAKER'))
    WITH CHECK (current_app_role() IN ('OWNER', 'CARETAKER'));

DROP POLICY IF EXISTS tenants_self ON tenants;
CREATE POLICY tenants_self ON tenants
    FOR SELECT USING (user_id = current_app_user_id());

DROP POLICY IF EXISTS tenants_self_update ON tenants;
CREATE POLICY tenants_self_update ON tenants
    FOR UPDATE USING (user_id = current_app_user_id())
    WITH CHECK (user_id = current_app_user_id());

-- ------------------------------------------------------------------
-- 9. RLS POLICIES — CONTRACTS
-- ------------------------------------------------------------------
DROP POLICY IF EXISTS contracts_staff ON contracts;
CREATE POLICY contracts_staff ON contracts
    FOR ALL USING (current_app_role() IN ('OWNER', 'CARETAKER'))
    WITH CHECK (current_app_role() IN ('OWNER', 'CARETAKER'));

DROP POLICY IF EXISTS contracts_tenant ON contracts;
CREATE POLICY contracts_tenant ON contracts
    FOR SELECT USING (
        tenant_id IN (SELECT tenant_id FROM tenants WHERE user_id = current_app_user_id())
        AND status = 'ACTIVE'
    );

-- ------------------------------------------------------------------
-- 10. RLS POLICIES — BILLING_STATEMENTS
-- ------------------------------------------------------------------
DROP POLICY IF EXISTS billing_staff ON billing_statements;
CREATE POLICY billing_staff ON billing_statements
    FOR ALL USING (current_app_role() IN ('OWNER', 'CARETAKER'))
    WITH CHECK (current_app_role() IN ('OWNER', 'CARETAKER'));

DROP POLICY IF EXISTS billing_tenant ON billing_statements;
CREATE POLICY billing_tenant ON billing_statements
    FOR SELECT USING (
        tenant_id IN (SELECT tenant_id FROM tenants WHERE user_id = current_app_user_id())
    );

-- ------------------------------------------------------------------
-- 11. RLS POLICIES — PAYMENTS
-- ------------------------------------------------------------------
DROP POLICY IF EXISTS payments_staff ON payments;
CREATE POLICY payments_staff ON payments
    FOR ALL USING (current_app_role() IN ('OWNER', 'CARETAKER'))
    WITH CHECK (current_app_role() IN ('OWNER', 'CARETAKER'));

DROP POLICY IF EXISTS payments_tenant ON payments;
CREATE POLICY payments_tenant ON payments
    FOR SELECT USING (
        tenant_id IN (SELECT tenant_id FROM tenants WHERE user_id = current_app_user_id())
    );

-- ------------------------------------------------------------------
-- 12. RLS POLICIES — ACTIVITY_LOGS (IMMUTABLE)
-- ------------------------------------------------------------------
DROP POLICY IF EXISTS audit_owner ON activity_logs;
CREATE POLICY audit_owner ON activity_logs
    FOR SELECT USING (current_app_role() = 'OWNER');

DROP POLICY IF EXISTS audit_caretaker ON activity_logs;
CREATE POLICY audit_caretaker ON activity_logs
    FOR SELECT USING (
        current_app_role() = 'CARETAKER'
        AND action NOT IN ('LOGIN', 'PASSWORD_CHANGE', 'ROLE_CHANGE')
    );

DROP POLICY IF EXISTS audit_insert ON activity_logs;
CREATE POLICY audit_insert ON activity_logs
    FOR INSERT WITH CHECK (current_app_role() IN ('OWNER', 'CARETAKER', 'TENANT', 'SYSTEM'));

-- ------------------------------------------------------------------
-- 13. RLS POLICIES — NOTIFICATIONS
-- ------------------------------------------------------------------
DROP POLICY IF EXISTS notifications_staff ON notifications;
CREATE POLICY notifications_staff ON notifications
    FOR ALL USING (current_app_role() IN ('OWNER', 'CARETAKER'))
    WITH CHECK (current_app_role() IN ('OWNER', 'CARETAKER'));

DROP POLICY IF EXISTS notifications_tenant ON notifications;
CREATE POLICY notifications_tenant ON notifications
    FOR SELECT USING (user_id = current_app_user_id());

DROP POLICY IF EXISTS notifications_tenant_update ON notifications;
CREATE POLICY notifications_tenant_update ON notifications
    FOR UPDATE USING (user_id = current_app_user_id())
    WITH CHECK (user_id = current_app_user_id());

-- ------------------------------------------------------------------
-- VERIFICATION (run after to confirm)
-- ------------------------------------------------------------------
SELECT rolname FROM pg_roles WHERE rolname LIKE 'rentahanan_%';
SELECT t.tablename, t.rowsecurity, c.relforcerowsecurity AS forcerowsecurity
FROM pg_tables t
JOIN pg_class c ON c.relname = t.tablename
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE t.schemaname = 'public' AND n.nspname = 'public'
  AND t.tablename IN ('users','rooms','beds','tenants','contracts','billing_statements','payments','activity_logs','notifications');
SELECT tablename, policyname, cmd FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename, policyname;