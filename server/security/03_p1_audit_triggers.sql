-- ========================================================
-- RenTahanan Immutable Audit Triggers — Priority 1
-- RUN THIS THIRD (after 02_p0_column_encryption.sql succeeds)
-- Project: hseedaysdtldwisgkcok
-- ========================================================

CREATE OR REPLACE FUNCTION audit_trigger_fn() RETURNS TRIGGER AS $$
DECLARE
    v_user_id INT;
    v_role TEXT;
    v_entity_id INT;
BEGIN
    v_user_id := NULLIF(current_setting('myapp.user_id', TRUE), '')::INT;
    v_role := COALESCE(NULLIF(current_setting('myapp.user_role', TRUE), ''), 'SYSTEM');

    IF TG_TABLE_NAME IN ('activity_logs', 'notifications') THEN
        RETURN NEW;
    END IF;

    -- Determine entity_id from various PK columns
    IF TG_OP = 'DELETE' THEN
        v_entity_id := COALESCE(OLD.tenant_id, OLD.bed_id, OLD.room_id, OLD.contract_id, OLD.billing_statement_id, OLD.payment_id, OLD.user_id, OLD.log_id, OLD.notification_id);
        INSERT INTO activity_logs (user_id, action, entity_type, entity_id, old_value, new_value)
        VALUES (v_user_id, TG_OP, TG_TABLE_NAME, v_entity_id,
            to_jsonb(OLD) - 'updated_at' - 'contact_number_enc' - 'emergency_contact_enc' - 'password_hash', NULL);
    ELSIF TG_OP = 'INSERT' THEN
        v_entity_id := COALESCE(NEW.tenant_id, NEW.bed_id, NEW.room_id, NEW.contract_id, NEW.billing_statement_id, NEW.payment_id, NEW.user_id, NEW.log_id, NEW.notification_id);
        INSERT INTO activity_logs (user_id, action, entity_type, entity_id, old_value, new_value)
        VALUES (v_user_id, TG_OP, TG_TABLE_NAME, v_entity_id,
            NULL, to_jsonb(NEW) - 'updated_at' - 'contact_number_enc' - 'emergency_contact_enc' - 'password_hash');
    ELSIF TG_OP = 'UPDATE' THEN
        v_entity_id := COALESCE(NEW.tenant_id, NEW.bed_id, NEW.room_id, NEW.contract_id, NEW.billing_statement_id, NEW.payment_id, NEW.user_id, NEW.log_id, NEW.notification_id);
        INSERT INTO activity_logs (user_id, action, entity_type, entity_id, old_value, new_value)
        VALUES (v_user_id, TG_OP, TG_TABLE_NAME, v_entity_id,
            to_jsonb(OLD) - 'updated_at' - 'contact_number_enc' - 'emergency_contact_enc' - 'password_hash',
            to_jsonb(NEW) - 'updated_at' - 'contact_number_enc' - 'emergency_contact_enc' - 'password_hash');
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Attach to all core tables
DROP TRIGGER IF EXISTS audit_users ON users;
CREATE TRIGGER audit_users AFTER INSERT OR UPDATE OR DELETE ON users FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

DROP TRIGGER IF EXISTS audit_rooms ON rooms;
CREATE TRIGGER audit_rooms AFTER INSERT OR UPDATE OR DELETE ON rooms FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

DROP TRIGGER IF EXISTS audit_beds ON beds;
CREATE TRIGGER audit_beds AFTER INSERT OR UPDATE OR DELETE ON beds FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

DROP TRIGGER IF EXISTS audit_tenants ON tenants;
CREATE TRIGGER audit_tenants AFTER INSERT OR UPDATE OR DELETE ON tenants FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

DROP TRIGGER IF EXISTS audit_contracts ON contracts;
CREATE TRIGGER audit_contracts AFTER INSERT OR UPDATE OR DELETE ON contracts FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

DROP TRIGGER IF EXISTS audit_billing_statements ON billing_statements;
CREATE TRIGGER audit_billing_statements AFTER INSERT OR UPDATE OR DELETE ON billing_statements FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

DROP TRIGGER IF EXISTS audit_payments ON payments;
CREATE TRIGGER audit_payments AFTER INSERT OR UPDATE OR DELETE ON payments FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

-- Protect activity_logs from tampering
REVOKE UPDATE, DELETE ON activity_logs FROM rentahanan_app;
REVOKE UPDATE, DELETE ON activity_logs FROM rentahanan_readonly;
GRANT TRUNCATE ON activity_logs TO rentahanan_migrate;

-- VERIFICATION
SELECT trigger_name, event_object_table FROM information_schema.triggers WHERE trigger_schema = 'public' AND trigger_name LIKE 'audit_%' ORDER BY event_object_table;