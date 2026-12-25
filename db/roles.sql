-- Run once as the administrator of a fresh, isolated dimin_dev database.
-- Set passwords interactively via psql after creation. Never put them here.
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'dimin_dev' THEN
    RAISE EXCEPTION 'Expected an isolated development database';
  END IF;
END
$$;
CREATE ROLE dimin_runtime LOGIN NOINHERIT;
CREATE ROLE dimin_importer LOGIN NOINHERIT;
CREATE ROLE dimin_migrator LOGIN NOINHERIT;
ALTER ROLE dimin_runtime SET statement_timeout = '5s';
ALTER ROLE dimin_runtime SET lock_timeout = '1s';
ALTER ROLE dimin_importer SET statement_timeout = '15s';
ALTER ROLE dimin_importer SET idle_in_transaction_session_timeout = '20s';
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE CREATE ON DATABASE dimin_dev FROM PUBLIC;
GRANT CONNECT ON DATABASE dimin_dev TO dimin_runtime, dimin_importer, dimin_migrator;
GRANT CREATE ON DATABASE dimin_dev TO dimin_migrator;
COMMIT;
