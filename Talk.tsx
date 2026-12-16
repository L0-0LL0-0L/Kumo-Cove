// Keep on-device narration optional and preserve the speaker for every caption.
import { useEffect, useState, useRef } from "react";
import type { Island } from "./island";
import type { Line } from "./minds";
import { TWIN_NAME } from "./story";
const voices = () =>
  window.speechSynthesis
    ?.getVoices()
    .filter((v) => v.localService && /^en([-_]|$)/i.test(v.lang)) ?? [];
function read(island: Island, line: Line) {
  const v = voices();
  if (!island.readAloud || !v.length || !window.SpeechSynthesisUtterance) return;
  const n = line.who === "nori",
    s = new SpeechSynthesisUtterance(line.text);
  s.voice = v[n ? 0 : 1] ?? v[0]!;
  s.lang = s.voice.lang;
  s.pitch = n ? 0.94 : 1.31;
  s.rate = n ? 0.99 : 1.09;
  s.volume = 0.83;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(s);
}
export function TalkLog({ island }: { island: Island }) {
  const c = island.talk;
  const [can, setCan] = useState(() => !!voices().length);
  const [on, setOn] = useState(island.readAloud);
  useEffect(() => {
    const changed = () => setCan(!!voices().length);
    window.speechSynthesis?.addEventListener?.("voiceschanged", changed);
    return () => window.speechSynthesis?.removeEventListener?.("voiceschanged", changed);
  }, []);
  const rows = [...c.history, ...c.archive.slice().reverse()];
  return (
    <div className="text-sm">
      <p className="font-extrabold text-teal" id="talk-status">
        {c.status}
      </p>
      {can ? (
        <button
          className="press mt-3 rounded-full border border-ink bg-paper px-4 py-2 font-bold"
          aria-pressed={on}
          onClick={() => {
            island.readAloud = !on;
            setOn(!on);
            if (on) window.speechSynthesis.cancel();
            else if (c.current || c.history.length) read(island, c.current ?? c.history[0]!);
          }}
        >
          {on ? "Turn off spoken dialogue" : "Hear them speak"}
        </button>
      ) : (
        <p className="mt-2 text-xs text-ink-soft">
          Speech bubbles on · No English voice installed on this device
        </p>
      )}
      <div className="mt-4" id="lines">
        {rows.length ? (
          rows.map((l, i) => (
            <article key={l.who + i} className="border-b border-ink/15 py-3">
              <b
                className={
                  l.who === "miso" ? "text-[oklch(.49_0.14_39)]" : "text-[oklch(.4_0.08_190)]"
                }
              >
                {TWIN_NAME[l.who]}
              </b>
              <span className="pl-2 text-xs text-ink-soft">
                {l.round ? "OpenAI · " + l.round : "Island story"}
              </span>
              <p className="mt-1 text-base font-semibold">{l.text}</p>
            </article>
          ))
        ) : (
          <p>The beach is quiet. When they speak, you’ll find their words here.</p>
        )}
      </div>
    </div>
  );
}
export function TalkBubble({ island }: { island: Island }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id = 0,
      shown = 0;
    const follow = () => {
      id = requestAnimationFrame(follow);
      const el = ref.current,
        line = island.talk.current;
      if (!el) return;
      if (!line) {
        el.hidden = true;
        return;
      }
      if (shown !== line.serial) {
        shown = line.serial;
        el.dataset["who"] = line.who;
        el.querySelector("b")!.textContent = TWIN_NAME[line.who];
        el.querySelector("span")!.textContent = line.text;
        read(island, line);
      }
      el.hidden = false;
      const pos = island.engine?.speaker(line.who) ?? { x: innerWidth / 2, y: innerHeight * 0.34 };
      const half = el.offsetWidth * 0.5,
        h = el.offsetHeight;
      const x = Math.min(innerWidth - half - 10, Math.max(half + 10, pos.x));
      const y = Math.min(innerHeight - 117, Math.max((innerHeight > 425 ? 66 : 6) + h, pos.y - 14));
      el.style.setProperty(
        "--pin",
        Math.round(Math.max(16, Math.min(half * 2 - 16, half + pos.x - x))) + "px",
      );
      el.style.transform =
        "translate3d(" + Math.round(x - half) + "px," + Math.round(y - h) + "px,0)";
    };
    follow();
    return () => cancelAnimationFrame(id);
  }, [island]);
  return (
    <div
      id="chat"
      className="paper"
      ref={ref}
      hidden
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <b />
      <span />
    </div>
  );
}
