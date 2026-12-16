// Map, story and memory tabs share a drawer so opening one keeps the island running.
import { useEffect, useRef, useState } from "react";

import { formatHour } from "./clock";
import { CHAPTERS, TWIN_NAME } from "./story";
import type { Memory } from "./types";

import { BellIcon, CloseIcon, Motif, PandaFace } from "./symbols";

import { Observatory } from "./Observatory";
import { TalkLog } from "./Talk";
import type { Island } from "./island";
import { Discoveries } from "./Discoveries";
export type JournalTab = "finds" | "observatory" | "talk" | "story" | "memories" | "visiting";

const TABS: { id: JournalTab; label: string }[] = [
  { id: "story", label: "Story" },
  { id: "finds", label: "Map & finds" },
  { id: "memories", label: "Memories" },
  { id: "observatory", label: "Observatory" },
  { id: "talk", label: "Talk" },
  { id: "visiting", label: "Visiting" },
];
const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

function when(at: number): string {
  const d = new Date(at);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return sameDay
    ? time
    : `${d.toLocaleDateString([], { day: "numeric", month: "short" })}, ${time}`;
}

interface Props {
  island: Island;
  tab: JournalTab;
  onTab: (tab: JournalTab) => void;
  onClose: () => void;
  memories: readonly Memory[];
  onRingBell: () => void;
}

export function Journal({ island, tab, onTab, onClose, memories, onRingBell }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [rings, setRings] = useState(0);
  useEffect(() => {
    closeRef.current?.focus();
  }, []);
  const ordered = [...memories].reverse();

  return (
    <aside
      role="dialog"
      aria-labelledby="journal-title"
      className="paper anim-drawer pointer-events-auto absolute inset-x-2 bottom-2 top-16 z-30 flex flex-col overflow-hidden rounded-3xl sm:inset-x-auto sm:bottom-3 sm:right-3 sm:top-3 sm:w-[25.5rem]"
    >
      <header className="relative border-b-[1.5px] border-dashed border-ink/40 px-5 pb-3 pt-4">
        <div className="flex items-center gap-3">
          <div className="flex -space-x-2">
            <PandaFace twin="nori" size={38} />
            <PandaFace twin="miso" size={38} />
          </div>
          <div className="min-w-0">
            <h2
              id="journal-title"
              className="font-story text-[1.55rem] leading-none font-semibold tracking-tight"
            >
              Kumo Cove
            </h2>
            <p className="mt-1 text-[0.78rem] font-semibold text-ink-soft">
              Nori &amp; Miso · Bellwake Island
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close journal"
            className="press ml-auto grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-paper"
          >
            <CloseIcon size={16} />
          </button>
        </div>
        <div role="tablist" aria-label="Journal sections" className="mt-3 flex flex-wrap gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="journal-panel"
              onClick={() => onTab(t.id)}
              className={`press rounded-full border-[1.5px] border-ink px-1.5 py-1 text-[0.76rem] font-bold ${tab === t.id ? "bg-ink text-paper hover:bg-ink" : "bg-paper"}`}
            >
              {t.label}
              {t.id === "memories" && memories.length > 0 ? (
                <span className="ml-1 font-semibold opacity-70 hidden">{memories.length}</span>
              ) : null}
            </button>
          ))}
        </div>
      </header>

      <div
        id="journal-panel"
        key={tab}
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        tabIndex={0}
        className="journal-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4 outline-hidden"
      >
        {tab === "finds" && <Discoveries island={island} close={onClose} />}
        {tab === "observatory" && <Observatory island={island} />}
        {tab === "story" && (
          <div className="space-y-8">
            {CHAPTERS.map((c, i) => (
              <article key={c.title}>
                <div className="flex items-center gap-3">
                  <Motif kind={c.motif} />
                  <div>
                    <p className="text-[0.68rem] font-extrabold tracking-[0.18em] text-ink-soft uppercase">
                      Chapter {NUMERALS[i]} · {c.voice}
                    </p>
                    <h3 className="font-story text-[1.25rem] leading-tight font-semibold">
                      {c.title}
                    </h3>
                  </div>
                </div>
                <div className="font-story mt-3 space-y-3 text-[0.98rem] leading-[1.62] text-ink">
                  {c.body.map((p) => (
                    <p key={p.slice(0, 24)}>{p}</p>
                  ))}
                </div>
                {i < CHAPTERS.length - 1 ? (
                  <svg
                    className="mx-auto mt-6 text-ink/45"
                    width="74"
                    height="10"
                    viewBox="0 0 74 10"
                    aria-hidden="true"
                  >
                    <path
                      d="M2 6c5-5 9-5 14 0s9 5 14 0 9-5 14 0 9 5 14 0 9-5 14 0"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.500"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <p className="mt-6 text-center text-[0.75rem] font-bold tracking-[0.2em] text-ink-soft uppercase">
                    One for where I am. One for where you are.
                  </p>
                )}
              </article>
            ))}
          </div>
        )}

        {tab === "talk" && <TalkLog island={island} />}
        {tab === "memories" && (
          <div>
            <p className="mb-4 text-[0.82rem] leading-snug font-semibold text-ink-soft">
              Written by the brothers as things happen. Kept on this device between visits.
            </p>
            {ordered.length === 0 ? (
              <p className="font-story rounded-2xl border-[1.5px] border-dashed border-ink/40 px-4 py-6 text-center text-[0.95rem] text-ink-soft">
                Nothing written yet. Give them a minute; the orange is in the air.
              </p>
            ) : (
              <ol className="space-y-3">
                {ordered.map((m) => (
                  <li
                    key={m.id}
                    className="relative rounded-2xl border-[1.5px] border-ink/70 bg-paper-deep/60 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2 text-[0.72rem] font-bold text-ink-soft">
                      <span
                        className={`inline-block size-2.5 rounded-full border border-ink ${m.who === "nori" ? "bg-teal" : "bg-coral"}`}
                      />
                      <span className="text-ink">{TWIN_NAME[m.who]}</span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={new Date(m.at).toISOString()}>{when(m.at)}</time>
                      <span className="ml-auto whitespace-nowrap">
                        Day {m.day + 1}, {formatHour(m.hour)}
                      </span>
                    </div>
                    <p
                      className={`font-story mt-1 text-[0.95rem] leading-snug ${m.who === "miso" ? "italic" : ""}`}
                    >
                      {m.text}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {tab === "visiting" && (
          <div className="space-y-4 text-[0.92rem] leading-snug">
            <p className="font-story text-[1rem]">
              The brothers look after themselves. They get hungry, tired, cold and bored separately,
              and decide together what to do about it. You are a quiet guest.
            </p>
            <dl className="space-y-3">
              {[
                [
                  "Look around",
                  "Drag to orbit. Scroll or pinch to zoom. Arrow keys and + / - work too.",
                ],
                [
                  "Swim together",
                  "Use Swim or S in daylight. Watch them paddle and splash in the cove, then choose Shore to call them back.",
                ],
                [
                  "Hear them talk",
                  "The Talk page shows their latest exchanges. When your browser has an English voice installed, you can switch on spoken dialogue there.",
                ],
                ["Say hello", "Tap Nori or Miso. Each answers in his own way."],
                [
                  "Call them together",
                  "Tap the hanging brass bell twice. One for where I am, one for where you are.",
                ],
                [
                  "Sky and time",
                  "The clock at the top left chooses weather and time of day, and gives the island back its own cycle.",
                ],
                ["The twins", "Their faces at the bottom open how each one is feeling."],
                [
                  "Coming back",
                  "The island keeps its clock while you are away and writes down what you missed.",
                ],
              ].map(([t, d]) => (
                <div key={t} className="grid grid-cols-[6.8rem_minmax(0,1fr)] gap-3">
                  <dt className="font-extrabold">{t}</dt>
                  <dd className="text-ink-soft">{d}</dd>
                </div>
              ))}
            </dl>
            <div className="rounded-2xl border-[1.5px] border-dashed border-ink/50 p-3.5">
              <p className="text-[0.82rem] font-semibold text-ink-soft">
                Cannot reach the bell? Ring it from here, twice.
              </p>
              <button
                type="button"
                onClick={() => {
                  onRingBell();
                  setRings((r) => r + 1);
                }}
                className="press paper mt-2 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[0.88rem] font-bold"
              >
                <BellIcon size={17} /> Tap the bell
              </button>
              <p
                aria-live="polite"
                className="mt-2 min-h-5 text-[0.8rem] font-semibold text-ink-soft"
              >
                {rings === 0
                  ? ""
                  : rings % 2 === 1
                    ? "One for where I am."
                    : "One for where you are. They are coming."}
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
