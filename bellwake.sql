-- Fresh installations start with minute slots and a disabled worker. Only the private scheduler
-- can claim calls.
CREATE TABLE public.bellwake_public (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  started_at timestamptz NOT NULL DEFAULT now(),
  interval_seconds integer NOT NULL DEFAULT 60,
  generated_at timestamptz,
  source text NOT NULL DEFAULT 'waiting' CHECK (source IN ('ai', 'waiting')),
  round integer NOT NULL DEFAULT 0,
  beats jsonb NOT NULL DEFAULT '[]'::jsonb,
  recent jsonb NOT NULL DEFAULT '[]'::jsonb
);
GRANT SELECT ON public.bellwake_public TO anon, authenticated;
GRANT ALL ON public.bellwake_public TO service_role;
ALTER TABLE public.bellwake_public ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read the public island state" ON public.bellwake_public
  FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.bellwake_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled boolean NOT NULL DEFAULT false,
  interval_minutes integer NOT NULL DEFAULT 1 CHECK (interval_minutes IN (1, 5, 15)),
  test_rounds_left integer NOT NULL DEFAULT 0 CHECK (test_rounds_left >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.bellwake_settings TO service_role;
ALTER TABLE public.bellwake_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bellwake_agents (
  who text PRIMARY KEY CHECK (who IN ('nori', 'miso')),
  needs jsonb NOT NULL,
  goal text NOT NULL DEFAULT '',
  memory jsonb NOT NULL DEFAULT '[]'::jsonb,
  history jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.bellwake_agents TO service_role;
ALTER TABLE public.bellwake_agents ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bellwake_slots (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slot_start timestamptz NOT NULL UNIQUE,
  ends_at timestamptz NOT NULL,
  interval_seconds integer NOT NULL,
  calls_used integer NOT NULL DEFAULT 0 CHECK (calls_used BETWEEN 0 AND 2),
  status text NOT NULL DEFAULT 'claimed' CHECK (status IN ('claimed', 'ok', 'failed')),
  error text,
  is_test boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bellwake_slots_ends_at_idx ON public.bellwake_slots (ends_at DESC);
GRANT ALL ON public.bellwake_slots TO service_role;
ALTER TABLE public.bellwake_slots ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bellwake_rounds (
  round integer PRIMARY KEY,
  slot_id bigint NOT NULL REFERENCES public.bellwake_slots(id),
  initiator text NOT NULL CHECK (initiator IN ('nori', 'miso')),
  model text NOT NULL,
  nori_output jsonb NOT NULL,
  miso_output jsonb NOT NULL,
  beats jsonb NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bellwake_rounds_slot_id_idx ON public.bellwake_rounds (slot_id);
GRANT ALL ON public.bellwake_rounds TO service_role;
ALTER TABLE public.bellwake_rounds ENABLE ROW LEVEL SECURITY;

INSERT INTO public.bellwake_public (id) VALUES (1);
INSERT INTO public.bellwake_settings (id) VALUES (1);
INSERT INTO public.bellwake_agents (who, needs, goal, memory) VALUES
  ('nori', '{"food":70,"energy":80,"warmth":75,"play":55,"bond":70}', 'Keep the tent ropes tight and Miso in sight.',
   '["The bell is cracked but two rings still mean I am here.","Miso got lost in the first rainstorm; I rang twice and he came."]'),
  ('miso', '{"food":65,"energy":90,"warmth":75,"play":45,"bond":70}', 'Find a new game for the last orange.',
   '["I named the red crab Captain Pinch.","Nori gives me the longer half of the bamboo and thinks I do not notice."]');

-- Atomically claims the current interval. Returns no row when the schedule is off
-- (and no test round is left) or when an interval that has not ended is already claimed.
CREATE FUNCTION public.bellwake_claim_slot()
RETURNS TABLE (slot_id bigint, interval_seconds integer, is_test boolean)
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  s public.bellwake_settings%ROWTYPE;
  v_now timestamptz := clock_timestamp();
  v_int integer;
  v_start timestamptz;
  v_id bigint;
  v_test boolean;
BEGIN
  SELECT * INTO s FROM public.bellwake_settings WHERE id = 1 FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF NOT s.enabled AND s.test_rounds_left <= 0 THEN RETURN; END IF;
  v_test := NOT s.enabled;
  v_int := s.interval_minutes * 60;
  v_start := to_timestamp(floor(extract(epoch FROM v_now) / v_int) * v_int);
  IF EXISTS (SELECT 1 FROM public.bellwake_slots b WHERE b.ends_at > v_now) THEN RETURN; END IF;
  INSERT INTO public.bellwake_slots (slot_start, ends_at, interval_seconds, is_test)
  VALUES (v_start, v_start + make_interval(secs => v_int), v_int, v_test)
  ON CONFLICT (slot_start) DO NOTHING
  RETURNING id INTO v_id;
  IF v_id IS NULL THEN RETURN; END IF;
  IF v_test THEN
    UPDATE public.bellwake_settings SET test_rounds_left = test_rounds_left - 1, updated_at = v_now WHERE id = 1;
  END IF;
  RETURN QUERY SELECT v_id, v_int, v_test;
END $$;

-- Spends one of the interval's two model calls; false when the budget is used up.
CREATE FUNCTION public.bellwake_use_call(p_slot bigint)
RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_ok boolean;
BEGIN
  UPDATE public.bellwake_slots SET calls_used = calls_used + 1
  WHERE id = p_slot AND calls_used < 2 AND status = 'claimed'
  RETURNING true INTO v_ok;
  RETURN coalesce(v_ok, false);
END $$;

CREATE FUNCTION public.bellwake_fail_slot(p_slot bigint, p_error text)
RETURNS void LANGUAGE sql SET search_path = public AS $$
  UPDATE public.bellwake_slots SET status = 'failed', error = left(p_error, 200)
  WHERE id = p_slot AND status = 'claimed';
$$;

-- Saves a checked round in one transaction: the round, both private memories and the public snapshot.
CREATE FUNCTION public.bellwake_commit_round(
  p_slot bigint, p_initiator text, p_model text,
  p_nori_output jsonb, p_miso_output jsonb, p_beats jsonb, p_lines jsonb,
  p_nori_state jsonb, p_miso_state jsonb
) RETURNS integer LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_round integer;
  v_now timestamptz := clock_timestamp();
  v_int integer;
  v_at bigint := floor(extract(epoch FROM clock_timestamp()) * 1000);
BEGIN
  SELECT b.interval_seconds INTO v_int FROM public.bellwake_slots b
  WHERE b.id = p_slot AND b.status = 'claimed' FOR UPDATE;
  IF v_int IS NULL THEN RAISE EXCEPTION 'slot is not open'; END IF;
  SELECT p.round + 1 INTO v_round FROM public.bellwake_public p WHERE p.id = 1 FOR UPDATE;
  INSERT INTO public.bellwake_rounds (round, slot_id, initiator, model, nori_output, miso_output, beats, generated_at)
  VALUES (v_round, p_slot, p_initiator, p_model, p_nori_output, p_miso_output, p_beats, v_now);
  UPDATE public.bellwake_agents SET needs = p_nori_state->'needs', goal = p_nori_state->>'goal',
    memory = p_nori_state->'memory', history = p_nori_state->'history', updated_at = v_now WHERE who = 'nori';
  UPDATE public.bellwake_agents SET needs = p_miso_state->'needs', goal = p_miso_state->>'goal',
    memory = p_miso_state->'memory', history = p_miso_state->'history', updated_at = v_now WHERE who = 'miso';
  UPDATE public.bellwake_public p SET
    generated_at = v_now, source = 'ai', round = v_round, beats = p_beats, interval_seconds = v_int,
    recent = (
      SELECT coalesce(jsonb_agg(e ORDER BY ord), '[]'::jsonb) FROM (
        SELECT e, ord FROM (
          SELECT e, row_number() OVER () AS ord FROM (
            SELECT e FROM jsonb_array_elements(p.recent) e
            UNION ALL
            SELECT jsonb_build_object('round', v_round, 'who', l->>'who', 'text', l->>'text', 'atMs', v_at)
            FROM jsonb_array_elements(p_lines) l
          ) a
        ) b ORDER BY ord DESC LIMIT 12
      ) c
    )
  WHERE p.id = 1;
  UPDATE public.bellwake_slots SET status = 'ok' WHERE id = p_slot;
  RETURN v_round;
END $$;

REVOKE EXECUTE ON FUNCTION public.bellwake_claim_slot() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bellwake_use_call(bigint) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bellwake_fail_slot(bigint, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bellwake_commit_round(bigint, text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bellwake_claim_slot() TO service_role;
GRANT EXECUTE ON FUNCTION public.bellwake_use_call(bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.bellwake_fail_slot(bigint, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.bellwake_commit_round(bigint, text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) TO service_role;


-- Kumo Cove memory upgrade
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
