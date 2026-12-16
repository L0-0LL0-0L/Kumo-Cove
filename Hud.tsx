// The name buttons explain the local simulation. The shared history lives in the Observatory.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { TIME_PRESETS, formatHour, isNight, type TimePreset } from "./clock";
import { TWIN_ABOUT, TWIN_NAME, feelingLine } from "./story";
import type { Needs, TwinId } from "./types";
import { WEATHER_LABEL, type WeatherChoice, type WeatherKind } from "./weather";
import type { Island } from "./island";

import { DiscoveryCard } from "./Discoveries";
import type { Mind, Want } from "./temperament";
import { Anchor, TreePine, Bird, Sprout, Telescope, Compass, Mail } from "lucide-react";
import { TalkBubble } from "./Talk";
import { Journal, type JournalTab } from "./Journal";
import {
  AutoIcon,
  BookIcon,
  BreezeIcon,
  CloudIcon,
  EyeIcon,
  EyeOffIcon,
  IslandIcon,
  MoonIcon,
  PandaFace,
  RainIcon,
  RecenterIcon,
  SoundOffIcon,
  SoundOnIcon,
  SunIcon,
  SunriseIcon,
  SunsetIcon,
} from "./symbols";

type Open = null | "clock" | "journal" | TwinId;

const WEATHER_ICON: Record<WeatherKind, typeof SunIcon> = {
  clear: SunIcon,
  breezy: BreezeIcon,
  overcast: CloudIcon,
  rain: RainIcon,
};
const WEATHER_CHOICES: { id: WeatherChoice; label: string; Icon: typeof SunIcon }[] = [
  { id: "auto", label: "Auto", Icon: AutoIcon },
  { id: "clear", label: "Sun", Icon: SunIcon },
  { id: "breezy", label: "Breeze", Icon: BreezeIcon },
  { id: "rain", label: "Rain", Icon: RainIcon },
];
const TIME_CHOICES: { id: TimePreset; label: string; Icon: typeof SunIcon }[] = [
  { id: "sunrise", label: "Sunrise", Icon: SunriseIcon },
  { id: "noon", label: "Noon", Icon: SunIcon },
  { id: "sunset", label: "Sunset", Icon: SunsetIcon },
  { id: "night", label: "Night", Icon: MoonIcon },
];
const NEED_LABEL: [keyof Needs, string][] = [
  ["hunger", "Fed"],
  ["energy", "Rested"],
  ["warmth", "Warm"],
  ["play", "Playful"],
  ["bond", "Close"],
];

const iconBtn = "press grid size-10 place-items-center rounded-full";

function Choice({
  active,
  label,
  Icon,
  onClick,
}: {
  active: boolean;
  label: string;
  Icon: typeof SunIcon;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`press flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl border-[1.5px] border-ink px-1 py-1.5 text-[0.7rem] font-bold ${active ? "bg-ink text-paper hover:bg-ink" : "bg-paper"}`}
    >
      <Icon size={17} />
      {label}
    </button>
  );
}

export function Hud({ island }: { island: Island }) {
  const s = useSyncExternalStore(island.subscribe, island.getState, island.getState);
  const showObservatory =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("view") === "observatory";
  const showFinds =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("view") === "finds";
  const [open, setOpen] = useState<Open>(showFinds || showObservatory ? "journal" : null);
  const [tab, setTab] = useState<JournalTab>(
    showFinds ? "finds" : showObservatory ? "observatory" : "story",
  );
  const [hidden, setHidden] = useState(false);
  const [offerSun, setOfferSun] = useState(false);
  const swimming = s.activity === "swim";
  const swim = useCallback(() => {
    setOfferSun(island.swim() === "unsafe");
    setOpen(null);
  }, [island]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOfferSun(false);
        if (!open && !hidden) island.recenter();
      }
      if (e.metaKey || e.altKey || e.ctrlKey || e.repeat || open) return;
      if (e.key.toLowerCase() === "r") island.play("salvage");
      if (e.key.toLowerCase() === "t") island.play("treehouse");
      if (e.key.toLowerCase() === "s") swim();
      if (e.key.toLowerCase() === "o") {
        setHidden(false);
        setTab("observatory");
        setOpen("journal");
      }
      if (e.key.toLowerCase() === "b") island.ringBell();
      if (e.key.toLowerCase() === "h") setHidden((w) => !w);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [island, open, swim, hidden]);
  useEffect(() => {
    if (open) setOfferSun(false);
  }, [open]);
  const rootRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  const toggle = useCallback((what: Exclude<Open, null>) => {
    setOpen((cur) => {
      if (cur === what) return null;
      lastFocus.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      return what;
    });
  }, []);
  const close = useCallback(() => {
    setOpen(null);
    lastFocus.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (open) close();
      else if (hidden) setHidden(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!open || open === "journal") return;
      const t = e.target;
      if (t instanceof Element && t.closest("[data-hud-surface]")) return;
      setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open, hidden, close]);

  // Keep the brothers out from behind open panels by shifting the camera's framing.
  useEffect(() => {
    const apply = () => {
      const wide = window.innerWidth >= 640;
      const twinOpen = open === "nori" || open === "miso";
      island.setInsets(
        open === "journal" && wide && !hidden ? 430 : 0,
        twinOpen && !wide && !hidden ? 430 : 0,
      );
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, [open, hidden, island]);

  const WeatherIcon = isNight(s.hour) && s.weather === "clear" ? MoonIcon : WEATHER_ICON[s.weather];
  const natural = s.weatherChoice === "auto" && s.timeChoice === null;

  if (hidden) {
    return (
      <div className="pointer-events-none absolute inset-0 z-20">
        <button
          type="button"
          onClick={() => setHidden(false)}
          aria-label="Show controls"
          className={`${iconBtn} paper pointer-events-auto absolute right-3 top-3 opacity-80`}
        >
          <EyeIcon />
        </button>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-0 z-20 text-ink select-none">
      {!open && !offerSun && !["loot", "read"].includes(island.sim.journey.phase) && (
        <TalkBubble island={island} />
      )}
      {offerSun && (
        <div
          className="paper pointer-events-auto absolute left-1/2 top-16 z-30 w-72 -translate-x-1/2 rounded-3xl p-4"
          data-hud-surface
        >
          <p className="mb-3 text-sm leading-snug font-bold">
            They stay ashore after dark and in the rain. Bring out the sun for a swim on your
            screen?
          </p>
          <div className="flex justify-between text-sm font-bold">
            <button type="button" onClick={() => setOfferSun(false)}>
              Stay here
            </button>
            <button
              id="fair"
              className="rounded-full bg-ink px-3 py-2 text-paper"
              type="button"
              onClick={() => {
                island.swim(true);
                setOfferSun(false);
              }}
            >
              Swim at noon
            </button>
          </div>
        </div>
      )}
      {/* top left: clock, weather, sound */}
      <div className="absolute left-3 top-3 z-[16] flex items-start gap-2" data-hud-surface>
        <div className="relative">
          <button
            type="button"
            onClick={() => toggle("clock")}
            aria-expanded={open === "clock"}
            aria-haspopup="dialog"
            aria-label={`Sky and time. ${formatHour(s.hour)}, ${WEATHER_LABEL[s.weather]}, day ${s.day + 1}`}
            className="press paper pointer-events-auto flex h-10 items-center gap-2 rounded-full pl-3 pr-3.5 text-[0.9rem] font-extrabold tabular-nums"
          >
            <WeatherIcon size={18} />
            <span>{formatHour(s.hour)}</span>
            <span className="hidden text-[0.78rem] font-bold text-ink-soft min-[555px]:inline">
              {WEATHER_LABEL[s.weather]}
            </span>
            {!natural ? (
              <span
                className="size-2 rounded-full border border-ink bg-saffron"
                aria-hidden="true"
              />
            ) : null}
          </button>
          {open === "clock" && (
            <div
              role="dialog"
              aria-label="Sky and time"
              className="paper anim-drop pointer-events-auto absolute left-0 top-12 w-[17.5rem] max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain rounded-3xl p-3.5"
            >
              <p className="text-[0.68rem] font-extrabold tracking-[0.16em] text-ink-soft uppercase">
                Weather
              </p>
              <div role="radiogroup" aria-label="Weather" className="mt-1.5 flex gap-1.5">
                {WEATHER_CHOICES.map((c) => (
                  <Choice
                    key={c.id}
                    active={s.weatherChoice === c.id}
                    label={c.label}
                    Icon={c.Icon}
                    onClick={() => island.setWeather(c.id)}
                  />
                ))}
              </div>
              <p className="mt-3 text-[0.68rem] font-extrabold tracking-[0.16em] text-ink-soft uppercase">
                Time of day
              </p>
              <div role="radiogroup" aria-label="Time of day" className="mt-1.5 flex gap-1.5">
                {TIME_CHOICES.map((c) => (
                  <Choice
                    key={c.id}
                    active={s.timeChoice === c.id}
                    label={c.label}
                    Icon={c.Icon}
                    onClick={() => island.setTime(c.id)}
                  />
                ))}
              </div>
              <p className="mt-3 text-[0.68rem] font-extrabold tracking-[0.16em] text-ink-soft uppercase">
                Island activities
              </p>
              <div className="mt-1.5 grid gap-1.5">
                {(
                  [
                    [
                      "treehouse",
                      island.sim.perch === "off" ? "Visit the treehouse" : "Climb down",
                      TreePine,
                    ],
                    ["salvage", "Search for ship parts", Anchor],
                    ["birds", "Call the bluebirds", Bird],
                    ["duel", "Bamboo duel", Sprout],
                    ["explore", "Find treasure", Compass],
                    ["bottle", "A letter in a bottle", Mail],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    id={id}
                    type="button"
                    className="press flex min-h-10 items-center gap-2 rounded-2xl border-[1.5px] border-ink/25 bg-white/50 px-3 py-2 text-[.84rem] font-extrabold hover:border-ink/70 hover:bg-white/80"
                    onClick={() => {
                      island.play(id);
                      close();
                    }}
                  >
                    <Icon
                      size={19}
                      color={id === "treehouse" ? "#146351" : id === "duel" ? "#438341" : "#167cae"}
                      strokeWidth={2.5}
                    />
                    {label}
                    {(id === "treehouse" || id === "salvage") && (
                      <kbd className="ml-auto rounded-lg border border-ink/25 px-1.5 text-xs">
                        {id === "salvage" ? "R" : "T"}
                      </kbd>
                    )}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="press mt-2 w-full rounded-full bg-ink py-2 font-bold text-paper text-sm"
                onClick={() => {
                  setTab("finds");
                  setOpen("journal");
                }}
              >
                Map &amp; finds
              </button>
              {!island.sim.playWeather && (
                <p className="mt-1.5 text-xs font-semibold text-ink-soft">
                  Beach games bring out the noon sun. Treehouse visits keep your time of day.
                </p>
              )}
              <div className="mt-3 flex items-center gap-2 border-t-[1.5px] border-dashed border-ink/35 pt-3">
                <p className="min-w-0 flex-1 text-[0.76rem] leading-tight font-semibold text-ink-soft">
                  {natural
                    ? `Day ${s.day + 1}. The island is keeping its own time.`
                    : `Held at ${s.timeChoice ? `${formatHour(TIME_PRESETS[s.timeChoice])}` : "its own hour"}${s.weatherChoice !== "auto" ? ", weather chosen" : ""}.`}
                </p>
                <button
                  type="button"
                  disabled={natural}
                  onClick={() => island.resumeNatural()}
                  className="press shrink-0 rounded-full border-[1.5px] border-ink bg-saffron px-3 py-1.5 text-[0.76rem] font-extrabold disabled:cursor-default disabled:border-ink/30 disabled:bg-transparent disabled:text-ink/40"
                >
                  Resume natural cycle
                </button>
              </div>
            </div>
          )}
        </div>
        <button
          type="button"
          id="sound"
          onClick={() => island.toggleSound()}
          aria-pressed={s.sound}
          aria-label={
            s.sound
              ? "Sound on. Turn sea, wind and bell sounds off"
              : "Sound off. Turn sea, wind and bell sounds on"
          }
          className={`${iconBtn} paper pointer-events-auto`}
        >
          {s.sound ? <SoundOnIcon /> : <SoundOffIcon />}
        </button>
        <button
          id="swim"
          className="press paper pointer-events-auto flex h-10 min-w-10 items-center justify-center gap-2 rounded-full px-2 min-[630px]:px-3 text-sm font-extrabold"
          type="button"
          onClick={swim}
          aria-pressed={swimming}
          aria-label={swimming ? "Return to shore" : "Swim in the shallows"}
          title={swimming ? "Return to shore" : "Swim in the shallows"}
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.95"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2 14q2.5 2.2 5 0t5 0 5 0 5 0M2 19q2.5 2.2 5 0t5 0 5 0 5 0M2 11l4-5 5 1 2 5" />
            <circle cx="17" cy="7.5" r="2.35" fill="#78cfc8" />
          </svg>
          <span className="hidden min-[630px]:inline">{swimming ? "Shore" : "Swim"}</span>
        </button>
      </div>

      {/* top right: journal and camera */}
      <div className="absolute right-3 top-3 flex items-center gap-2" data-hud-surface>
        <div
          className="paper pointer-events-auto flex h-10 items-center rounded-full px-0.5"
          role="group"
          style={
            open === "clock" || open === "nori" || open === "miso"
              ? { visibility: "hidden" }
              : undefined
          }
          aria-label="Camera"
        >
          {s.webgl && (
            <>
              <button
                type="button"
                onClick={() => island.recenter()}
                aria-label="Recenter on the brothers"
                className="press grid size-9 place-items-center rounded-full"
              >
                <RecenterIcon size={17} />
              </button>
              <button
                type="button"
                onClick={() => island.toggleOverview()}
                aria-pressed={s.overview}
                aria-label={
                  s.overview ? "Return from island overview" : "Pull back to see the island"
                }
                className={`press grid size-9 place-items-center rounded-full ${s.overview ? "bg-ink text-paper hover:bg-ink" : ""}`}
              >
                <IslandIcon size={18} />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setOpen(null);
              setHidden(true);
            }}
            aria-label="Hide controls"
            className="press grid size-9 place-items-center rounded-full"
          >
            <EyeOffIcon size={17} />
          </button>
        </div>
        <button
          type="button"
          id="observatory"
          aria-label="Observatory"
          aria-keyshortcuts="O"
          title="Open the observatory (O)"
          aria-haspopup="dialog"
          aria-expanded={open === "journal" && tab === "observatory"}
          className="press paper pointer-events-auto hidden h-10 items-center gap-2 rounded-full px-3 text-[0.9rem] font-extrabold min-[720px]:flex"
          onClick={() => {
            if (open !== "journal" || tab === "observatory") toggle("journal");
            setTab("observatory");
          }}
        >
          <Telescope size={18} strokeWidth={2.1} />
          Observatory
        </button>
        <button
          type="button"
          aria-label="Journal"
          id="journal"
          onClick={() => {
            if (tab === "observatory") setTab("story");
            if (open !== "journal" || tab !== "observatory") toggle("journal");
          }}
          aria-expanded={open === "journal"}
          aria-haspopup="dialog"
          className="press paper pointer-events-auto flex h-10 items-center gap-2 rounded-full pl-3 pr-4 text-[0.9rem] font-extrabold"
        >
          <BookIcon size={18} />
          <span className="hidden min-[485px]:inline">Journal</span>
        </button>
      </div>

      {!open && !offerSun && (
        <DiscoveryCard
          island={island}
          open={() => {
            setTab("finds");
            setOpen("journal");
          }}
        />
      )}
      {open === "journal" && (
        <Journal
          island={island}
          tab={tab}
          onTab={setTab}
          onClose={close}
          memories={s.memories}
          onRingBell={() => island.ringBell()}
        />
      )}

      {/* bottom centre: what they are doing, and the twins */}
      <div
        data-cove-drawer={open === "journal" ? "open" : undefined}
        style={open === "clock" ? { visibility: "hidden" } : undefined}
        className="absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-2 px-3"
      >
        {(open === "nori" || open === "miso") && (
          <TwinCard
            twin={open}
            needs={s.needs[open]}
            mind={island.sim.life[open].mind}
            activity={s.activity}
            onHello={() => island.poke(open)}
            onStory={() => {
              setTab("story");
              setOpen("journal");
            }}
          />
        )}
        <p
          aria-live="polite"
          style={open === "nori" || open === "miso" ? { display: "none" } : undefined}
          className="max-w-[min(92vw,34rem)] rounded-full border border-ink/25 bg-paper/85 px-3.5 py-1 text-center text-[0.8rem] leading-snug font-bold text-ink shadow-[1px_2px_0_0_color-mix(in_oklab,var(--ink)_18%,transparent)] backdrop-blur-sm"
        >
          <span id="action">{s.sentence}</span>
        </p>
        <div className="flex gap-2.5" data-hud-surface>
          {(["nori", "miso"] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => toggle(id)}
              aria-expanded={open === id}
              aria-haspopup="dialog"
              aria-label={`${TWIN_NAME[id]}: how he is feeling`}
              className={`press paper pointer-events-auto flex h-12 items-center gap-1.5 rounded-full pl-1.5 pr-4 text-[0.9rem] font-extrabold ${open === id ? "bg-paper-deep" : ""}`}
              style={{
                borderBottomColor: id === "nori" ? "var(--teal)" : "var(--coral)",
                borderBottomWidth: 3,
              }}
            >
              <PandaFace twin={id} size={38} />
              {TWIN_NAME[id]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const wishLabel: Record<Want, string> = {
  salvage: "a useful find for the wreck",
  treehouse: "a little time above the waves",
  interlude: "a little time to himself",
  explore: "a walk over the ridge",
  bottle: "to check the tide for letters",
  duel: "a round of Two Captains",
  birds: "to race the bluebirds",
  plant: "to tend the garden",
  patch: "to mend the tent",
  swim: "a dip in the blue pool",
  toss: "to play catch",
  tag: "a game of tag",
  comb: "to search the beach",
  bamboo: "a bite of bamboo",
  rest: "a quiet rest",
  fire: "to warm his paws",
  rain: "shelter from the rain",
  sleep: "a good sleep",
  arches: "to visit the arches",
};
function TwinCard({
  mind,
  twin,
  needs,
  activity,
  onHello,
  onStory,
}: {
  mind: Mind;
  twin: TwinId;
  needs: Needs;
  activity: string;
  onHello: () => void;
  onStory: () => void;
}) {
  const accent = twin === "nori" ? "var(--teal)" : "var(--coral)";
  return (
    <div
      role="dialog"
      aria-label={`${TWIN_NAME[twin]}`}
      data-hud-surface
      className="paper anim-rise pointer-events-auto max-h-[calc(100dvh-10.5rem)] overflow-y-auto w-[min(92vw,21rem)] rounded-3xl p-3.5 sm:absolute sm:bottom-0 sm:left-3"
    >
      <div className="flex items-start gap-3">
        <span className="shrink-0">
          <PandaFace twin={twin} size={52} />
        </span>
        <div className="min-w-0">
          <h2 className="font-story text-[1.2rem] leading-none font-semibold">{TWIN_NAME[twin]}</h2>
          <p className="mt-1 text-[0.76rem] leading-snug font-semibold text-ink-soft">
            {TWIN_ABOUT[twin]}
          </p>
        </div>
      </div>
      <p
        className={`font-story mt-3 [@media(max-height:620px)]:hidden border-l-[3px] pl-3 text-[0.95rem] leading-snug ${twin === "miso" ? "italic" : ""}`}
        style={{ borderColor: accent }}
      >
        {feelingLine(twin, needs, activity)}
      </p>
      <div className="mt-2 rounded-2xl bg-ink/5 px-3 py-2 text-[.8rem] leading-snug">
        <p className="font-extrabold">
          {mind.mood} · {mind.zone}
        </p>
        <p className="font-semibold">He’d like {wishLabel[mind.wish]}.</p>
        <div className="mt-1 flex flex-wrap gap-x-3 text-[.71rem] font-bold">
          <span>Wants company {Math.round(mind.company * 100)}%</span>
          <span>Confidence {Math.round(mind.confidence * 100)}%</span>
        </div>
      </div>
      <ul className="mt-3 space-y-1.5">
        {NEED_LABEL.map(([key, label]) => {
          const v = Math.round(needs[key] * 100);
          return (
            <li
              key={key}
              className="grid grid-cols-[4.2rem_minmax(0,1fr)] items-center gap-2 text-[0.74rem] font-bold"
            >
              <span id={`${twin}-${key}`}>{label}</span>
              <div
                role="meter"
                aria-labelledby={`${twin}-${key}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={v}
                className="h-2.5 overflow-hidden rounded-full border-[1.5px] border-ink bg-paper-deep"
              >
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(4, v)}%`, backgroundColor: accent }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onHello}
          className="press flex-1 rounded-full border-[1.5px] border-ink bg-paper px-3 py-1.5 text-[0.8rem] font-extrabold"
        >
          Say hello
        </button>
        <button
          type="button"
          onClick={onStory}
          className="press flex-1 rounded-full border-[1.5px] border-ink bg-ink px-3 py-1.5 text-[0.8rem] font-extrabold text-paper hover:bg-ink"
        >
          Read their story
        </button>
      </div>
    </div>
  );
}
