// The shared record trails the last plan until the worker can record what actually happened.
import { useState } from "react";
import {
  MoonStar,
  Sprout,
  TreePine,
  Tent,
  Footprints,
  NotebookPen,
  Check,
  Waves,
} from "lucide-react";
import type { Island } from "./island";
import { formatHour } from "./clock";
import {
  advice,
  aspiration,
  brothers,
  dream,
  facts,
  nextAddition,
  ready,
  talents,
  type Life,
  type Skill,
} from "./life";
import { TWIN_NAME } from "./story";
import type { TwinId } from "./types";
import { PandaFace } from "./symbols";

function Moonrise() {
  return (
    <svg className="ko-moon" viewBox="0 0 120 92" fill="none" aria-hidden="true">
      <circle cx="69" cy="34" r="17" fill="#ffda88" />
      <circle cx="75" cy="29" r="14.8" fill="#214552" />
      <g fill="#ffedae">
        <path d="m37 21 1.3 5 5 1.4-5 1.5-1.3 5-1.6-5-5-1.5 5-1.4zM87 43l1 3.4 3.4 1-3.4 1-1 3-1-3-3.4-1 3.4-1z" />
        {[
          [16, 40],
          [45, 11],
          [49, 40],
          [89, 16],
          [97, 30],
          [11, 18],
          [27, 49],
          [103, 9],
          [64, 56],
          [76, 54],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 2 ? 0.85 : 1.3} />
        ))}
      </g>
      <path d="M8 79Q27 59 38 70L51 64L85 67Q102 48 121 53V92H8Z" fill="#3a7b79" />
      <path
        fill="#122e3b"
        fillRule="evenodd"
        d="M76 78 81 68 87 57 97 52 102 47 110 49 114 56 123 40V85H77ZM86 76H103L101 62 94 61Z"
      />
      <path d="M0 83Q22 74 44 78T86 77T126 77V96H0Z" fill="#71b9ac" />
      <g stroke="#fff2bd" strokeWidth="1.4" strokeLinecap="round">
        <path d="M53 72h13m4 0h4m-11 4h7m-25 6h18m10 0h5m-20 4h9" />
      </g>
      <path d="M3 91Q10 83 22 83L32 74 43 83 61 93" fill="#122e3b" />
      <path d="m17 83 10-18 12 18Z" fill="#ef994c" />
      <path d="m27 65 15 5 9 13H39Z" fill="#bf5d33" />
      <path d="m23 83 4-11 5 11Z" fill="#ffeba1" />
    </svg>
  );
}
function Traits({ life, who }: { life: Life; who: TwinId }) {
  const p = life[who],
    name = TWIN_NAME[who];
  const led = (k: Skill) => life.events.filter((e) => e.kind === k && e.who === who).length;
  const skills = (Object.entries(p.practice) as [Skill, number][])
    .sort((a, b) => b[1] - a[1] || led(b[0]) - led(a[0]))
    .slice(0, 2);
  return (
    <article className={"ko-twin " + who}>
      <div className="ko-row">
        <PandaFace twin={who} size={31} />
        <div>
          <h4 className="font-story">{name}</h4>
          <small>{who === "nori" ? "The caretaker" : "The explorer"}</small>
        </div>
      </div>
      {(["curiosity", "confidence", "care"] as const).map((k) => (
        <div className="ko-stat" key={k}>
          <div>
            {k}
            <b>{p[k]}</b>
          </div>
          <div className="ko-track">
            <span style={{ width: p[k] + "%" }} />
          </div>
        </div>
      ))}
      <p className="ko-kicker">Most practised</p>
      {skills.length ? (
        skills.map(([s, n]) => (
          <p className="ko-skill" key={s}>
            {talents[s]} <strong>×{n}</strong>
          </p>
        ))
      ) : (
        <p className="ko-skill">First steps</p>
      )}
      <small>
        Led {p.led} {p.led === 1 ? "activity" : "activities"}
      </small>
    </article>
  );
}
function Home({ life: l }: { life: Life }) {
  const c = l.camp;
  return (
    <section className="ko-block">
      <h4>
        <Tent size={17} /> Making a home
      </h4>
      <div className="ko-stock">
        {[
          [c.cuttings, c.cuttings === 1 ? "cutting" : "cuttings"],
          [c.fibre, "fibre"],
          [c.water, c.water === 1 ? "cup of rain" : "cups of rain"],
        ].map(([v, n]) => (
          <div key={n}>
            <b className="font-story">{v}</b> {n}
          </div>
        ))}
      </div>
      <p className="ko-project">
        {c.brace ? <Check /> : <Tent />} <b>Tent brace</b>{" "}
        {c.brace ? "Secure" : ready(c, "patch") ? "Ready to mend" : "1 cutting + 1 fibre"}
      </p>
      <p className="ko-project">
        <Sprout /> <b>Bamboo · {c.shoots}/3</b>
        {c.shoots === 3 ? "Planted" : ready(c, "plant") ? "Ready to grow" : "1 cutting + 1 cup"}
      </p>
      <p className="ko-project">
        <TreePine /> <b>Treehouse · {l.treehouse.days}</b> Up next, {nextAddition(l.treehouse.days)}
      </p>
    </section>
  );
}
function Episodes({ life: l }: { life: Life }) {
  const [limit, setLimit] = useState(5);
  return (
    <section className="ko-block">
      <h4>
        <Footprints size={17} /> Island record
      </h4>
      {l.count === 0 ? (
        <p>Their first footprint will appear when they finish an activity.</p>
      ) : (
        <ol>
          {l.events
            .slice(-limit)
            .reverse()
            .map((e) => (
              <li key={e.id}>
                <span className={"ko-dot " + e.who} />
                <div>
                  <b>{facts[e.kind]}</b>
                  <small>
                    Day {e.day + 1} · {formatHour(e.hour)} · {e.weather} · {TWIN_NAME[e.who]} led
                  </small>
                </div>
              </li>
            ))}
        </ol>
      )}
      {limit < l.events.length && (
        <button className="ko-more" onClick={() => setLimit((v) => v + 8)}>
          Earlier moments ↓
        </button>
      )}
    </section>
  );
}
function Dreams({ life: l }: { life: Life }) {
  const [more, setMore] = useState(false);
  return (
    <section className="ko-block">
      <h4>
        <MoonStar size={17} /> Night notes
      </h4>
      {l.nights.length === 0 ? (
        <p>When they fall asleep, each brother will pick a moment to carry into tomorrow.</p>
      ) : (
        l.nights
          .slice(more ? 0 : -2)
          .reverse()
          .map((n) => (
            <div key={n.who + n.day} className="ko-dream">
              <b>
                {TWIN_NAME[n.who]} · Night {n.day + 1}
              </b>
              <p className="font-story">“{dream(n)}”</p>
              <small>Tomorrow · {advice[n.focus]}</small>
            </div>
          ))
      )}
      {l.nights.length > 2 && (
        <button className="ko-more" onClick={() => setMore(!more)}>
          {more ? "Latest night ↑" : "Previous nights ↓"}
        </button>
      )}
    </section>
  );
}

export function Observatory({ island }: { island: Island }) {
  const shared = island.talk.observatory;
  const [source, setSource] = useState<"auto" | "here" | "island">("auto");
  const active = !!island.talk.round;
  const online = !!shared && (source === "island" || (source === "auto" && active));
  const l = online ? shared.life : island.sim.life;
  return (
    <div className="ko">
      <header>
        <Moonrise />
        <div>
          <p className="ko-kicker">Kumo Cove</p>
          <h3 className="font-story">Observatory</h3>
          <p>
            {l.count} {l.count === 1 ? "moment" : "moments"} · {l.nightsLived}{" "}
            {l.nightsLived === 1 ? "night" : "nights"}
          </p>
        </div>
      </header>
      {shared && (
        <div className="ko-switch">
          <button onClick={() => setSource("island")} aria-pressed={online}>
            Shared island
          </button>
          <button onClick={() => setSource("here")} aria-pressed={!online}>
            This device
          </button>
        </div>
      )}
      <p className="ko-source">
        <Waves size={15} />
        {online
          ? "Shared history · Through round " + shared.round
          : active
            ? "On this device · OpenAI round " + island.talk.round
            : "On this device · Local simulation"}
      </p>
      <div className="ko-pair">
        {brothers.map((who) => (
          <Traits key={who} life={l} who={who} />
        ))}
      </div>
      <section className="ko-block">
        <h4>
          <NotebookPen size={17} /> What they want to try
        </h4>
        {brothers.map((who) => (
          <p className="ko-aim" key={who}>
            <b className={who}>{TWIN_NAME[who]}</b> {advice[aspiration(l, who)]}
          </p>
        ))}
      </section>
      <Home life={l} />
      <Dreams life={l} />
      <Episodes life={l} />
      <p className="ko-end">
        The twins’ traits change as they practise together. These scores describe life in the
        simulation. Their private notes stay with them.
      </p>
    </div>
  );
}
