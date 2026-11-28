# TIZIBANE Africa 2.0 — Controlled Live Schema Export Runbook

**Status:** Prepared; export not yet executed.  
**Target:** Live Supabase project `pqgqdhzcpaugxcfokjrk` (West EU / Ireland).  
**Purpose:** Produce a controlled schema-only SQL export for comparison and an isolated restore rehearsal.  
**Safety boundary:** Read-only source operation. Do not apply migrations, run DDL/DML, create a hosted Supabase project/branch, or change production settings.

## Why this must run on an owner-controlled machine

The available Supabase project connector can inspect catalog metadata and execute read-only SQL, but it does not provide a schema-dump/download operation. The current work container has no Supabase CLI, Docker, or `psql`. The export therefore needs to run on the project owner's machine, where the database connection string can be entered privately. Never send the connection string, database password, service-role key, or dump contents through chat.

## Prerequisites

- Docker Desktop installed and running.
- Supabase CLI installed and available as `supabase`.
- Access to the project's Supabase Dashboard and database connection string.
- A local private backup directory outside the Git repository.

Supabase's `supabase db dump` uses `pg_dump` in a container and applies Supabase-specific exclusions. Do not substitute raw `pg_dump` for this platform export.

## Git Bash procedure (Windows)

Run in Git Bash. First verify tools:

```bash
supabase --version
docker version
```

Both commands must complete successfully. Then enter the database connection string without echoing it to the terminal:

```bash
read -rsp "Paste the TIZIBANE database connection string (input hidden): " SUPABASE_DB_URL
echo
export SUPABASE_DB_URL
```

Create a private output directory outside the repository and export only the schema:

```bash
OUT_DIR="$HOME/tizibane-private-backups"
mkdir -p "$OUT_DIR"
chmod 700 "$OUT_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
supabase db dump --db-url "$SUPABASE_DB_URL" -f "$OUT_DIR/tizibane-live-schema-$STAMP.sql"
sha256sum "$OUT_DIR/tizibane-live-schema-$STAMP.sql" | tee "$OUT_DIR/tizibane-live-schema-$STAMP.sha256"
unset SUPABASE_DB_URL
```

The default `db dump` output is schema-only: it does not include table data or custom roles. Supabase-managed schemas (including `auth`, `storage`, and extension-owned schemas) are filtered by the CLI. This is expected and must be documented in the comparison; the app schema, functions, policies, triggers, and grants included by the CLI are the main comparison target. Auth/Storage platform configuration and Storage object bytes require separate inventories/backups.

## Immediate validation (do not restore yet)

1. Confirm the command exits with status 0 and the SQL file is non-empty.
2. Record the exact CLI version, UTC export timestamp, file size, SHA-256, project reference, and Postgres major version.
3. Keep the SQL and checksum in the private backup directory; do not commit them to Git or paste the SQL into chat.
4. Share only the CLI version, success/failure status, file size, SHA-256, and any redacted error text. Do not share credentials.

## Follow-on gates

1. Inspect the dump locally for expected schemas and object sections; compare against the 2.0 baseline manifest.
2. Obtain any required role/grant material separately and assess platform-managed dependencies before restore. Do not assume a schema-only file alone is a complete Supabase project backup.
3. Restore into a disposable local Supabase/Postgres environment matching the live Postgres major version as closely as practical. Do not create a hosted project or branch for this.
4. Verify object counts and normalized definitions: tables/columns, constraints, indexes, views, types, functions (including owner/security/search_path/grants), triggers, RLS enablement/policies, publication memberships, and required extensions.
5. Only after the isolated restore and comparison pass may the database be described as reproducible.

## References

- [Supabase CLI — db dump](https://supabase.com/docs/reference/cli/supabase-db-dump)
- [Supabase — Restore a platform project to self-hosted](https://supabase.com/docs/guides/self-hosting/restore-from-platform)
