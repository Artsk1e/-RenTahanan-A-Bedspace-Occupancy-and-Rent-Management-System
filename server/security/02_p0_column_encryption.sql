-- ========================================================
-- RenTahanan Column Encryption for PII — Priority 0
-- RUN THIS SECOND (after 01_p0_hardening.sql succeeds)
-- Project: hseedaysdtldwisgkcok
-- ========================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Add encrypted columns
ALTER TABLE tenants
    ADD COLUMN IF NOT EXISTS contact_number_enc BYTEA,
    ADD COLUMN IF NOT EXISTS emergency_contact_enc BYTEA;

-- Encrypt existing data with your MASTER_KEY
DO $$
DECLARE
    master_key TEXT := '<CHANGE_ME_BASE64_MASTER_KEY>';
    rec RECORD;
BEGIN
    FOR rec IN SELECT tenant_id, contact_number, emergency_contact FROM tenants LOOP
        UPDATE tenants SET
            contact_number_enc = pgp_sym_encrypt(rec.contact_number, master_key),
            emergency_contact_enc = pgp_sym_encrypt(rec.emergency_contact, master_key)
        WHERE tenant_id = rec.tenant_id;
    END LOOP;
    RAISE NOTICE 'Encrypted % tenant records', (SELECT COUNT(*) FROM tenants);
END $$;

-- Create decryption views
-- pgp_sym_decrypt expects key as TEXT (base64 string), not bytea
CREATE OR REPLACE VIEW tenants_pii_staff AS
SELECT
    t.tenant_id, t.user_id, t.first_name, t.last_name,
    pgp_sym_decrypt(t.contact_number_enc, current_setting('myapp.encryption_key')) AS contact_number,
    pgp_sym_decrypt(t.emergency_contact_enc, current_setting('myapp.encryption_key')) AS emergency_contact,
    t.status, t.created_at, t.updated_at
FROM tenants t;

CREATE OR REPLACE VIEW tenants_pii_self AS
SELECT
    t.tenant_id, t.user_id, t.first_name, t.last_name,
    pgp_sym_decrypt(t.contact_number_enc, current_setting('myapp.encryption_key')) AS contact_number,
    pgp_sym_decrypt(t.emergency_contact_enc, current_setting('myapp.encryption_key')) AS emergency_contact,
    t.status, t.created_at, t.updated_at
FROM tenants t
WHERE t.user_id = current_setting('myapp.user_id')::INT;

GRANT SELECT ON tenants_pii_staff TO rentahanan_app;
GRANT SELECT ON tenants_pii_self TO rentahanan_app;

ALTER VIEW tenants_pii_staff SET (security_barrier = TRUE);
ALTER VIEW tenants_pii_self SET (security_barrier = TRUE);

-- Auto-encrypt trigger
-- pgp_sym_encrypt expects key as TEXT (base64 string), not bytea
CREATE OR REPLACE FUNCTION encrypt_tenant_pii() RETURNS TRIGGER AS $$
DECLARE
    master_key TEXT := current_setting('myapp.encryption_key');
BEGIN
    IF NEW.contact_number IS NOT NULL THEN
        NEW.contact_number_enc := pgp_sym_encrypt(NEW.contact_number, master_key);
        NEW.contact_number := NULL;
    END IF;
    IF NEW.emergency_contact IS NOT NULL THEN
        NEW.emergency_contact_enc := pgp_sym_encrypt(NEW.emergency_contact, master_key);
        NEW.emergency_contact := NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

DROP TRIGGER IF EXISTS encrypt_tenant_pii_trigger ON tenants;
CREATE TRIGGER encrypt_tenant_pii_trigger
    BEFORE INSERT OR UPDATE ON tenants
    FOR EACH ROW EXECUTE FUNCTION encrypt_tenant_pii();

-- VERIFICATION
SELECT tenant_id, contact_number_enc IS NOT NULL AS has_enc_contact, emergency_contact_enc IS NOT NULL AS has_enc_emergency FROM tenants;