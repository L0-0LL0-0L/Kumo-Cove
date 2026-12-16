-- The embedding reservation stays single-use when the worker changes from five minutes to one.
-- Upgrade existing Kumo Cove v1.1 databases once before enabling a minute worker.
-- Keeps the current cadence and enabled flag until both worker and clients are ready.
BEGIN;
CREATE OR REPLACE FUNCTION public.kumo_claim_embedding(p_slot bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path TO public
AS $body$
BEGIN
  UPDATE public.bellwake_slots SET embedding_used = true
    WHERE id = p_slot AND status='claimed' AND ends_at>clock_timestamp()
    AND NOT embedding_used AND interval_seconds>=60;
  RETURN FOUND;
END $body$;
REVOKE ALL ON FUNCTION public.kumo_claim_embedding(bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kumo_claim_embedding(bigint) TO service_role;

COMMIT;

-- Once the new worker is deployed, run the following statement and change
-- your existing private job to once a minute. Never run two schedulers.
-- UPDATE public.bellwake_settings SET interval_minutes=1,updated_at=now() WHERE id=1;
