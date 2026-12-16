// Replay only elapsed activity time before selecting observations for the next two prompts.
import { beatsForInterval } from "./contract";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "./database-types";
import { yardSenses } from "./salvage";
import { JEWELS, LETTERS } from "./exploration";
import { Simulation } from "./sim";
import {
  brothers,
  advice,
  aspiration,
  dream,
  nextAddition,
  freshLife,
  parseLife,
  personal,
  ready,
  type Life,
  type Episode,
} from "./life";
import { causewayOpen, tideAt } from "./world";
import { WEATHER_LEVELS } from "./weather";
import { type Beat, type Brother, type Activity, ACTIVITIES } from "./contract";
import { momentAt, worldSeconds, type Needs } from "./forecast";
import type { AgentState } from "./prompts.server";

type Client = SupabaseClient<Database>;
type PrivateState = { life: Life; needs: Record<Brother, Needs>; last: Activity | null };
type Past = {
  startedAtMs: number;
  generatedAtMs: number;
  round: number;
  interval: number;
  beats: Beat[];
};
export type AtCamp = {
  camp: Life["camp"];
  senses: string;
  habit: string;
  recall: string[];
  reflection: string;
  mind?: Life["nori"]["mind"];
};
export type Learned = {
  needs: Record<Brother, Needs>;
  last: Activity | null;
  views: Record<Brother, AtCamp>;
};
const json = (value: unknown): Json => JSON.parse(JSON.stringify(value)) as Json;

/** Local domain embeddings. Synonyms have shared coordinates, other terms are hashed.
 * These are independent of the optional 512-dimensional OpenAI index. */
const themes = [
  /rain|shower|storm|puddle|cloud|water cup|droplet|drip|downpour/,
  /swim|paddl|shore|splash|lagoon|shallow|wave|pool/,
  /treehouse|ladder|joinery|rope|tent|sail|patch|roof|brace|fibre|mend|knot|shelter/,
  /bamboo|breakfast|shoot|food|hungr|meal|cutting|gather/,
  /garden|plant|soil|root|grow|sprout|seed/,
  /ship|wreck|fish|bow|lookout|hull|salvage|someday yard|rudder|rigging|tiller/,
  /arch|tide|cross|stone|causeway|path|ford/,
  /horizon|quiet branch|sunset|dusk|fire|warm|cold|ember|chill/,
  /sleep|dream|night|bed|tired|nap|rest/,
  /orange|fruit|catch|throw|toss|ball/,
  /comb|shell|search|sand|crab|beach/,
  /bell|lost|home|protect|ring|answer|together/,
  /run|tag|chase|race|laugh/,
  /treasure|explor|ridge|trail|gem|chest|coin|bottle|letter|note/,
  /captain|duel|bamboo stick|clack|rhythm|tap/,
  /bluebird|bird|wing|chirp|flock|feather|beak/,
];
export function concept(sentence: string): number[] {
  const a = new Array<number>(128).fill(0);
  const s = sentence.toLowerCase();
  themes.forEach((p, i) => {
    if (p.test(s)) a[i] = 4;
  });
  for (const word of s.match(/[a-z]{3,}/g) ?? []) {
    let n = 0;
    for (const ch of word) n = (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0;
    a[16 + (n % 111)] = 0.7;
  }
  a[127] = 0.1;
  const norm = Math.hypot(...a);
  return a.map((x) => Math.round((x / norm) * 1e5) / 1e5);
}
function record(e: Episode, who: Brother, round: number) {
  const note = personal(e, who);
  return {
    event_id: round + "." + e.id,
    day: e.day,
    who,
    note,
    embedding: concept(e.kind + " " + note),
  };
}
/** Advance only elapsed time. A proposed action is not an event. This is the
 * authoritative server run, independent of camera, visitor and device clock. */
export function finishRound(prior: PrivateState, prev: Past, now: number) {
  const life = parseLife(prior.life) ?? freshLife(),
    old = life.count,
    night = life.lastNight;
  const t0 = worldSeconds(prev.generatedAtMs, prev.startedAtMs);
  if (
    !Number.isFinite(t0) ||
    t0 < 0 ||
    prev.interval < 60 ||
    prev.interval > 900 ||
    prev.beats.length !== beatsForInterval(prev.interval) ||
    prev.generatedAtMs > now
  )
    throw Error("bad round time");
  const duration = Math.min(prev.interval, (now - prev.generatedAtMs) / 1000);
  let elapsed = 0;
  const sim = new Simulation({
    seed: prev.round * 7919 + 99,
    now: () => prev.generatedAtMs + elapsed * 1000,
  });
  sim.life = life;
  sim.worldSeconds = t0;
  sim.weatherKind = momentAt(t0).weather;
  sim.weather = { ...WEATHER_LEVELS[sim.weatherKind] };
  for (const who of brothers) {
    const { food, ...v } = prior.needs[who];
    sim.twin(who).needs = {
      hunger: food / 100,
      energy: v.energy / 100,
      play: v.play / 100,
      bond: v.bond / 100,
      warmth: v.warmth / 100,
    };
  }
  const seen: Episode[] = [];
  let lastIndex = -1,
    marker = old;
  const dt = 1 / 15;
  for (let f = 0; f < Math.ceil(duration / dt); f++) {
    elapsed = f * dt;
    const index = Math.min(
      prev.beats.length - 1,
      Math.floor((elapsed * prev.beats.length) / prev.interval),
    );
    if (lastIndex !== index) {
      const b = prev.beats[index]!;
      sim.plan(b.activity, prev.interval / prev.beats.length, prev.round + "/" + index, b.leader);
      lastIndex = index;
    }
    sim.step(Math.min(dt, duration - elapsed));
    if (life.count > marker) {
      seen.push(...life.events.filter((e) => e.id > marker));
      marker = life.count;
    }
    sim.events.length = 0;
  }
  const needs = {} as Record<Brother, Needs>;
  for (const who of brothers) {
    const { hunger, energy, play, bond, warmth } = sim.twin(who).needs,
      pct = (n: number) => Math.round(n * 100);
    needs[who] = {
      food: pct(hunger),
      energy: pct(energy),
      play: pct(play),
      bond: pct(bond),
      warmth: pct(warmth),
    };
  }
  const last =
    seen
      .map((e) => e.kind)
      .reverse()
      .find((k): k is Extract<Activity, Episode["kind"]> => ACTIVITIES.some((v) => v === k)) ??
    prior.last;
  const state: PrivateState = { life, needs, last };
  const nights = life.nights
    .filter((n) => n.day > night)
    .map((n) => ({ who: n.who, day: n.day, payload: n }));
  const events = seen.map((e) => ({ event_id: prev.round + "." + e.id, day: e.day, payload: e }));
  const memories = seen.flatMap((e) => brothers.map((who) => record(e, who, prev.round)));
  return { state, events, memories, nights, snapshot: { round: prev.round, life } };
}
function context(l: Life, who: Brother, now: number, goal: string) {
  const me = l[who],
    sky = momentAt(now),
    tonight = l.nights
      .slice()
      .reverse()
      .find((n) => n.who === who);
  const open = causewayOpen(tideAt(sky.hour) + 0.035);
  const sights = [
    "at last observation in the " + me.mind.zone,
    me.mind.mood + " with " + Math.round(me.mind.company * 100) + "% need for company",
    "brother " + me.mind.separation.toFixed(1) + " metres away",
    "interested in " + me.mind.wish,
    sky.weather,
    sky.light,
    open ? "stones open" : "path under water",
    "tide " + sky.tide,
    sky.light === "day" && sky.weather !== "rain"
      ? "bluebirds may visit the open beach"
      : "bluebirds are roosting",
    l.finds.boxes
      ? l.finds.coins + " coins from " + l.finds.boxes + " chests"
      : "unexplored far beaches",
    l.finds.worn[who] >= 0 ? "wearing " + JEWELS[l.finds.worn[who]]![0] : "",
    l.finds.notes.length ? "last bottle read " + LETTERS[l.finds.notes.at(-1)!]![1] : "",
    yardSenses(l.yard, now, who),
    "Quiet Branch treehouse, " +
      l.treehouse.days +
      " improvements. " +
      (l.treehouse.lastDay < sky.day
        ? "Due today: " + nextAddition(l.treehouse.days)
        : "Today’s work is done. Visit to rest"),
    ready(l.camp, "plant") ? "can plant" : "",
    ready(l.camp, "patch") ? "can patch" : "",
    l.events.at(-1)?.kind ?? "",
  ]
    .filter(Boolean)
    .join(", ");
  const aim = aspiration(l, who);
  const thought = tonight
    ? dream(tonight) + " Tomorrow's idea: " + advice[tonight.focus]
    : "No night of shared experience yet.";
  return {
    query: [sights, goal, advice[aim]].join(". ").slice(0, 640),
    view: {
      mind: me.mind,
      camp: l.camp,
      senses: sights,
      habit:
        "Curiosity " +
        me.curiosity +
        ", confidence " +
        me.confidence +
        ", care " +
        me.care +
        " out of 100. Activities practised: " +
        Object.entries(me.practice)
          .map(([k, v]) => k + " " + v)
          .join(", ") +
        ". Consider: " +
        advice[aim],
      reflection: thought,
      recall: [] as string[],
    },
  };
}
type IndexEntry = { who: string; event_id: string; note: string };
/** One optional batch per claimed worker run. No visitor path or automatic retries. */
export async function embedBatch(inputs: string[], key: string): Promise<number[][]> {
  if (!key || inputs.length < 1 || inputs.length > 34 || inputs.some((t) => t.length > 650))
    throw Error("embedding budget");
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    signal: AbortSignal.timeout(9000),
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "text-embedding-3-small", dimensions: 512, input: inputs }),
  });
  if (!res.ok) throw Error("embeddings unavailable");
  const body = (await res.json()) as { data?: { index: number; embedding: number[] }[] };
  if (!Array.isArray(body.data) || body.data.length !== inputs.length)
    throw Error("invalid embeddings");
  return body.data
    .sort((a, b) => a.index - b.index)
    .map(({ embedding: v, index }, i) => {
      if (
        index !== i ||
        !Array.isArray(v) ||
        v.length !== 512 ||
        !v.every(Number.isFinite) ||
        !v.some((n) => n !== 0)
      )
        throw Error("invalid vector");
      return v;
    });
}
export const semanticEnabled = () => process.env["KUMO_OPENAI_EMBEDDINGS"] !== "0";
async function indexOnce(client: Client, slot: number, queries: string[]) {
  const key = process.env["OPENAI_API_KEY"];
  if (!semanticEnabled() || !key) return null;
  const pending = await client
    .from("kumo_memory")
    .select("who,event_id,note")
    .is("semantic", null)
    .order("created_at")
    .order("event_id")
    .order("who")
    .limit(32);
  if (pending.error) return null;
  const rows: IndexEntry[] = pending.data;
  const gate = await client.rpc("kumo_claim_embedding", { p_slot: slot });
  if (gate.error || gate.data !== true) return null;
  const v = await embedBatch([...queries, ...rows.map((r) => r.note)], key);
  if (rows.length) {
    const indexed = await client.rpc("kumo_index", {
      p_entries: json(rows.map(({ event_id, who }, i) => ({ event_id, who, semantic: v[i + 2] }))),
    });
    if (indexed.error) return null;
  }
  return v.slice(0, 2);
}
export async function learn(
  client: Client,
  slot: number,
  prev: Past,
  agents: Record<Brother, AgentState>,
  now: number,
): Promise<Learned> {
  const { data: s, error } = await client
    .from("kumo_state")
    .select("round_seen,revision,state")
    .eq("id", 1)
    .single();
  if (error || !s) throw Error("history unavailable");
  const raw = s.state as Partial<PrivateState> | null;
  const restored = parseLife(raw?.life);
  if (s.revision > 0 && !restored) throw Error("history invalid");
  let prior: PrivateState = {
    life: restored ?? freshLife(),
    needs: raw?.needs ?? { nori: agents.nori.needs, miso: agents.miso.needs },
    last: raw?.last ?? null,
  };
  if (prev.round > s.round_seen && prev.generatedAtMs > 0) {
    const outcome = finishRound(prior, prev, now);
    const commit = await client.rpc("kumo_record", {
      p_slot: slot,
      p_round: prev.round,
      p_revision: s.revision,
      p_state: json(outcome.state),
      p_snapshot: json(outcome.snapshot),
      p_events: json(outcome.events),
      p_memories: json(outcome.memories),
      p_nights: json(outcome.nights),
    });
    if (commit.error || !commit.data) throw Error("stale outcome");
    prior = outcome.state;
  }
  const views = {} as Record<Brother, AtCamp>;
  const ctx = brothers.map((who) =>
    context(prior.life, who, worldSeconds(now, prev.startedAtMs), agents[who].goal),
  );
  const semantic = prior.life.count
    ? await indexOnce(
        client,
        slot,
        ctx.map((x) => x.query),
      ).catch(() => null)
    : null;
  await Promise.all(
    brothers.map(async (who, i) => {
      const { query, view } = ctx[i]!;
      const first = semantic?.[i];
      const find = async (v: number[]) => {
        const r = await client.rpc("kumo_match", { p_who: who, p_query: v, p_limit: 4 });
        if (r.error) throw Error("recall failed");
        return r.data.filter((x) => Number.isFinite(x.score) && x.score > 0.15).map((x) => x.note);
      };
      const matches = first ? await find(first) : [];
      const nearby = prior.life.count ? await find(concept(query)) : [];
      view.recall = [
        ...new Set([
          ...matches.slice(0, 3),
          ...nearby,
          ...prior.life.events.slice(-2).map((e) => personal(e, who)),
        ]),
      ].slice(0, 5);
      views[who] = view;
    }),
  );
  return { needs: prior.needs, last: prior.last, views };
}
