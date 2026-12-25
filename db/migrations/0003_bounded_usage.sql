-- Remove stale pseudonyms in small indexed batches as new traffic arrives.
CREATE OR REPLACE FUNCTION dimin.reserve_window(subject text, bucket text, ceiling integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  started timestamptz := date_trunc('minute',statement_timestamp());
BEGIN
  IF ceiling IS NULL OR ceiling NOT BETWEEN 1 AND 600 OR
     bucket IS NULL OR bucket NOT IN ('catalog','chat','registry','status','paid')
     THEN RETURN false; END IF;
  DELETE FROM dimin.rate_windows WHERE ctid IN
    (SELECT ctid FROM dimin.rate_windows WHERE expires_at <= started
     ORDER BY expires_at LIMIT 64 FOR UPDATE SKIP LOCKED);
  INSERT INTO dimin.rate_windows (subject_hash,scope,window_start,expires_at)
    VALUES (subject,bucket,started,started + interval '1 minute')
  ON CONFLICT (subject_hash,scope,window_start) DO UPDATE
    SET hits = dimin.rate_windows.hits + 1 WHERE dimin.rate_windows.hits < ceiling;
  RETURN FOUND;
END
$$;
--> statement-breakpoint
-- A single shared UTC bucket survives identity-secret rotations and cold starts.
-- The fixed admission reserves twenty cents and does not refund failed calls.
CREATE FUNCTION dimin.admit_paid(subject text, budget_cents integer) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  started timestamptz := date_trunc('day',statement_timestamp(),'UTC');
  cap integer := least(100,budget_cents / 20);
BEGIN
  IF budget_cents IS NULL OR cap < 1 THEN RETURN 'budget'; END IF;
  IF NOT dimin.reserve_window(subject,'paid',3) THEN RETURN 'busy'; END IF;
  INSERT INTO dimin.rate_windows (subject_hash,scope,window_start,expires_at)
    VALUES (repeat('0',64),'paid_day',started,started + interval '24 hours')
  ON CONFLICT (subject_hash,scope,window_start) DO UPDATE
    SET hits = dimin.rate_windows.hits + 1 WHERE dimin.rate_windows.hits < cap;
  IF NOT FOUND THEN RETURN 'budget'; END IF;
  RETURN 'allowed';
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION dimin.admit_paid(text,integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION dimin.admit_paid(text,integer) TO dimin_runtime;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION dimin.reserve_claude_day(text,integer) FROM dimin_runtime;
