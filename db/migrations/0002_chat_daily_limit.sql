-- One atomic UTC-day quota per deployment. No questions, identities or keys.
CREATE FUNCTION dimin.reserve_claude_day(subject text, ceiling integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  started timestamptz := date_trunc('day', statement_timestamp(), 'UTC');
BEGIN
  IF ceiling IS NULL OR ceiling < 1 THEN RETURN false; END IF;
  INSERT INTO dimin.rate_windows(subject_hash,scope,window_start,expires_at)
  VALUES(subject,'claude_day',started,started + interval '24 hours')
  ON CONFLICT (subject_hash,scope,window_start) DO UPDATE
    SET hits = dimin.rate_windows.hits + 1 WHERE dimin.rate_windows.hits < ceiling;
  RETURN FOUND;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION dimin.reserve_claude_day(text,integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION dimin.reserve_claude_day(text,integer) TO dimin_runtime;
