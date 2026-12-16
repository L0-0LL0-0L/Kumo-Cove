-- Apply this upgrade to a Bellwake installation without the Kumo tables.
-- Existing Bellwake deployments only, once. Fresh installs already include these tables.
BEGIN;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

CREATE TABLE public.kumo_state (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  revision integer NOT NULL DEFAULT 0,
  round_seen integer NOT NULL DEFAULT 0,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.kumo_public (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.kumo_events (
  event_id text PRIMARY KEY,
  round integer NOT NULL,
  day integer NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.kumo_memory (
  who text NOT NULL CHECK (who IN ('nori', 'miso')),
  event_id text NOT NULL,
  day integer NOT NULL,
  note text NOT NULL,
  embedding extensions.vector(128) NOT NULL,
  semantic extensions.vector(512),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (who, event_id)
);
CREATE INDEX kumo_memory_who_day_idx ON public.kumo_memory (who, day);

CREATE TABLE public.kumo_nights (
  who text NOT NULL CHECK (who IN ('nori', 'miso')),
  day integer NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (who, day)
);

REVOKE ALL ON public.kumo_state, public.kumo_public, public.kumo_events, public.kumo_memory, public.kumo_nights FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.kumo_public TO anon, authenticated;
GRANT ALL ON public.kumo_state, public.kumo_public, public.kumo_events, public.kumo_memory, public.kumo_nights TO service_role;

ALTER TABLE public.kumo_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kumo_public ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kumo_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kumo_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kumo_nights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read the public cove snapshot" ON public.kumo_public
  FOR SELECT TO anon, authenticated USING (true);

INSERT INTO public.kumo_state (id, round_seen)
VALUES (1, coalesce((SELECT round FROM public.bellwake_public WHERE id = 1), 0));
INSERT INTO public.kumo_public (id) VALUES (1);

CREATE FUNCTION public.kumo_record(
  p_slot bigint, p_round integer, p_revision integer, p_state jsonb, p_snapshot jsonb,
  p_events jsonb, p_memories jsonb, p_nights jsonb
) RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO public, extensions
AS $function$
DECLARE
  s public.kumo_state%ROWTYPE;
  v_now timestamptz := clock_timestamp();
BEGIN
  SELECT * INTO s FROM public.kumo_state WHERE id = 1 FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF p_round IS NULL OR p_revision IS NULL OR p_slot IS NULL THEN RETURN false; END IF;
  IF s.revision <> p_revision OR s.round_seen >= p_round THEN RETURN false; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.bellwake_public p WHERE p.id = 1 AND p.round = p_round AND p.source = 'ai'
  ) THEN RETURN false; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.bellwake_slots b
    WHERE b.id = p_slot AND b.status = 'claimed' AND b.ends_at > v_now
    FOR SHARE
  ) THEN RETURN false; END IF;

  INSERT INTO public.kumo_events (event_id, round, day, payload)
  SELECT e->>'event_id', p_round, (e->>'day')::integer, e->'payload'
  FROM jsonb_array_elements(coalesce(p_events, '[]'::jsonb)) e
  ON CONFLICT DO NOTHING;

  INSERT INTO public.kumo_memory (who, event_id, day, note, embedding)
  SELECT m->>'who', m->>'event_id', (m->>'day')::integer, m->>'note',
         (m->'embedding')::text::extensions.vector(128)
  FROM jsonb_array_elements(coalesce(p_memories, '[]'::jsonb)) m
  ON CONFLICT DO NOTHING;

  INSERT INTO public.kumo_nights (who, day, payload)
  SELECT n->>'who', (n->>'day')::integer, n->'payload'
  FROM jsonb_array_elements(coalesce(p_nights, '[]'::jsonb)) n
  ON CONFLICT DO NOTHING;

  UPDATE public.kumo_state
  SET state = coalesce(p_state, '{}'::jsonb), round_seen = p_round, revision = revision + 1, updated_at = v_now
  WHERE id = 1;
  UPDATE public.kumo_public
  SET snapshot = coalesce(p_snapshot, '{}'::jsonb), updated_at = v_now
  WHERE id = 1;
  RETURN true;
END $function$;

CREATE FUNCTION public.kumo_match(p_who text, p_query jsonb, p_limit integer)
RETURNS TABLE(event_id text, day integer, note text, score double precision)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path TO public, extensions
AS $function$
DECLARE
  v_limit integer := least(6, greatest(1, coalesce(p_limit, 1)));
  v_len integer;
BEGIN
  IF p_query IS NULL OR jsonb_typeof(p_query) <> 'array' THEN RETURN; END IF;
  v_len := jsonb_array_length(p_query);
  IF v_len = 128 THEN
    RETURN QUERY
    SELECT m.event_id, m.day, m.note,
           (1 - (m.embedding OPERATOR(extensions.<=>) p_query::text::extensions.vector(128)))::double precision AS score
    FROM public.kumo_memory m
    WHERE m.who = p_who
    ORDER BY score DESC NULLS LAST, m.day DESC, m.event_id ASC
    LIMIT v_limit;
  ELSIF v_len = 512 THEN
    RETURN QUERY
    SELECT m.event_id, m.day, m.note,
           (1 - (m.semantic OPERATOR(extensions.<=>) p_query::text::extensions.vector(512)))::double precision AS score
    FROM public.kumo_memory m
    WHERE m.who = p_who AND m.semantic IS NOT NULL
    ORDER BY score DESC NULLS LAST, m.day DESC, m.event_id ASC
    LIMIT v_limit;
  END IF;
  RETURN;
END $function$;

CREATE FUNCTION public.kumo_index(p_entries jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO public, extensions
AS $function$
DECLARE v_count integer;
BEGIN
  IF p_entries IS NULL OR jsonb_typeof(p_entries) <> 'array' THEN RETURN 0; END IF;
  IF jsonb_array_length(p_entries) > 32 THEN
    RAISE EXCEPTION 'kumo_index accepts at most 32 entries';
  END IF;
  UPDATE public.kumo_memory m
  SET semantic = (e->'semantic')::text::extensions.vector(512)
  FROM jsonb_array_elements(p_entries) e
  WHERE m.who = e->>'who' AND m.event_id = e->>'event_id' AND m.semantic IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END $function$;

REVOKE ALL ON FUNCTION public.kumo_record(bigint, integer, integer, jsonb, jsonb, jsonb, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.kumo_match(text, jsonb, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.kumo_index(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.kumo_record(bigint, integer, integer, jsonb, jsonb, jsonb, jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.kumo_match(text, jsonb, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.kumo_index(jsonb) TO service_role;

ALTER TABLE public.bellwake_slots ADD COLUMN embedding_used boolean NOT NULL DEFAULT false;

CREATE FUNCTION public.kumo_claim_embedding(p_slot bigint)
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
