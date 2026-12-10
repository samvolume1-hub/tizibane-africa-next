-- End-user roles must never receive table-maintenance privileges on
-- API-exposed application tables. RLS does not protect TRUNCATE.
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
ON ALL TABLES IN SCHEMA public
FROM anon, authenticated;

-- Application migrations execute as postgres. Keep future public tables safe.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLES FROM anon, authenticated;
