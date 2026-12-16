// Chart points and the live cub markers share island coordinates. Only a real arrival unlocks a
// find.
import { useSyncExternalStore } from "react";
import { Anchor, Check, Coins, Compass, Gem, Mail, TentTree } from "lucide-react";
import {
  BEACHES,
  cacheSite,
  coastPoint,
  CROSSING,
  JEWELS,
  LETTERS,
  PLAN,
  TIDELINE,
} from "./exploration";
import { dist, TAU, type P2 } from "./mathx";
import { TWIN_NAME } from "./story";
import { nextAddition } from "./life";
import { PARTS, KITS, available, kitReady, stored } from "./salvage";
import { inland, TENT, TREE, YARD, WRECK } from "./world";
import type { Island } from "./island";

const belt = (inset: number) =>
  PLAN.map((_, i) =>
    coastPoint((i * TAU) / PLAN.length, inset)
      .map((x) => x.toFixed(2))
      .join(","),
  ).join(" ");
const sand = belt(0),
  grass = belt(6),
  forest = belt(11),
  ridge = belt(19);
const places = BEACHES.map((_, i) => coastPoint(Math.PI + (2 - i) * 0.465, 5));
const button =
  "press inline-flex items-center justify-center gap-1.5 px-2 py-2 text-[.79rem] font-extrabold rounded-2xl border-[1.5px] border-ink";
export function Discoveries({ island, close }: { island: Island; close: () => void }) {
  const s = useSyncExternalStore(island.subscribe, island.getState, island.getState);
  const {
    journey: j,
    life: { finds: f, treehouse: loft, yard },
    twins,
  } = island.sim;
  const site =
    j.busy && j.site && j.phase !== "home" && j.phase !== "loot"
      ? j.site
      : cacheSite(s.day, f.boxes);
  const [x, z] = site.point;
  const saved = stored(yard);
  const drift = island.sim.ashore.filter(
    (item) =>
      available(yard, item) &&
      !(
        item === island.sim.haul.find && ["lift", "carry", "place"].includes(island.sim.haul.phase)
      ),
  );
  const go = (point?: P2) => {
    if (point && dist(...point, ...YARD) < 4) island.play("salvage", YARD);
    else if (point && dist(...point, ...TREE) < 3.7) island.play("treehouse");
    else if (point && dist(...point, ...TIDELINE) < 4) island.play("bottle");
    else island.play("explore", point && dist(...point, x, z) > 4 ? point : undefined);
    close();
  };
  return (
    <section aria-label="Map and finds" className="text-sm leading-snug font-semibold">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-story text-[1.3rem]">Bellwake Island</h2>
        <span className="inline-flex items-center gap-1 font-extrabold">
          <Coins size={16} color="#99651d" />
          {f.coins} coins
        </span>
      </div>
      <svg
        viewBox="-71 -44 101 80"
        className="cursor-crosshair w-full rounded-[1.15rem] border-[1.5px] border-ink/65 bg-[#a3ded8]"
        role="img"
        aria-label={
          "Island chart. Treasure at " +
          site.name +
          ". The Quiet Branch treehouse is south of camp. Someday Yard overlooks the shipwreck. Tap the island for a walk."
        }
        onClick={(e) => {
          const m = e.currentTarget.getScreenCTM();
          if (!m) return;
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
          if (dist(p.x, p.y, ...YARD) < 4 || inland(p.x, p.y) >= -1) go([p.x, p.y]);
        }}
      >
        <g fill="none" stroke="#f8f6cf" strokeWidth=".48" opacity=".86">
          {[
            [10, -33],
            [-63, -13],
            [-58, 15],
            [6, 22],
            [-56, -29],
            [-66, 3],
            [12, 10],
          ].map(([a, b]) => (
            <path
              key={a}
              transform={"translate(" + a + " " + b + ")"}
              d="M-3 0 Q-1.5 -1.1 0 0 T3 0 M-2 1.6 Q-.6 .5 1 1.6"
            />
          ))}
        </g>
        <polygon points={sand} stroke="#70c3bc" fill="#72c8bc" strokeWidth="6" />
        <polygon points={sand} fill="#f7da97" stroke="#fffae3" strokeWidth="1.25" />
        <polygon points={grass} fill="#b6d77e" />
        <polygon points={forest} fill="#78b577" />
        <polygon points={ridge} fill="#529577" />
        {places.map(([a, b], k) =>
          f.visited.includes(k) ? (
            <circle
              key={k}
              cx={a}
              cy={b}
              r="1.05"
              fill="#fff9d6"
              stroke="#395d56"
              strokeWidth=".36"
            />
          ) : null,
        )}
        <g stroke="#275d50" strokeWidth=".34" strokeLinejoin="round">
          {[
            [-37, -4],
            [-23, -17],
            [-26, 10],
            [-33, 13],
            [-17, 13],
            [-11, -18],
            [-42, -12],
            [-38, -22],
            [-22, 20],
            [-12, 5],
            [-34, 4],
            [-29, -24],
          ].map(([a, b], i) => (
            <g key={i} transform={"translate(" + a + " " + b + ")"}>
              <path stroke="#594931" strokeWidth=".7" d="M0 1.6 Q-.62 .1 0 -1.3" />
              <path
                fill="#31795a"
                d="M0 -1.3 Q1.4 -3.6 2.5 -1.4 L.7 -1.1 Q2.5 -.85 2.1 .81 L0 -.78 L-1.85 .78 Q-2.1 -.64 -.96 -1 Q-2.46 -1.25 -2.8 -.2 Q-2.1 -3.5 0 -1.3Z"
              />
            </g>
          ))}
          <path fill="#d6b780" d="M-31 -5 L-25 -14 L-21 -9 L-19 -11 L-15 -5Z" />
          <path
            fill="#fff4ce"
            d="M-27.8 -9.8 L-25 -14 L-22.6 -11 L-24.5 -11.4 L-25 -10.55 L-26 -11Z"
          />
        </g>
        <polyline
          points={[TENT, ...CROSSING, site.point].map((q) => q.join(",")).join(" ")}
          fill="none"
          stroke="#734e32"
          strokeDasharray="1 1.3"
          strokeLinecap="round"
          strokeWidth=".67"
        />
        <g
          transform={"translate(" + TENT.join(" ") + ")"}
          stroke="#744622"
          strokeWidth=".48"
          strokeLinejoin="round"
        >
          <path d="M-3 2 L0 -2.6 L2 -2 L4 2Z" fill="#ed9140" />
          <path d="M-1.2 2 L0 -.65 L1.6 2Z" fill="#78452f" />
        </g>
        <g
          transform={"translate(" + TIDELINE.join(" ") + ") rotate(28)"}
          fill="#008780"
          stroke="#fff9d9"
          strokeWidth=".45"
        >
          <path d="M-.7 -2.6H.7V-1L1.3 -.3V2.1H-1.3V-.3L-.7 -1Z" />
        </g>
        <g transform={"translate(" + x + " " + z + ")"}>
          <circle r="3.4" fill="#fff3cb" />
          <path
            d="M-1.64 -1.64L1.64 1.64M-1.64 1.64L1.64 -1.64"
            stroke="#c7462d"
            strokeWidth="1.28"
            strokeLinecap="round"
          />
        </g>
        <path
          d="M7.8 -14 Q12 -22 20 -24"
          fill="none"
          stroke="#316967"
          strokeWidth=".55"
          strokeLinecap="round"
          strokeDasharray=".86 1.38"
        />
        <g transform={"translate(" + WRECK.join(" ") + ") rotate(12)"}>
          <title>The shipwreck</title>
          <path d="M-4 .1H3.8L2.36 2.4H-2.6Z" fill="#7d4327" />
          <path d="M0 0V-4.7" stroke="#573627" strokeWidth=".52" />
          <path d="M-.35 -4.56L-3.12 -.58H-.35ZM.38 -3.93V-.78H2.49Z" fill="#ffefd0" />
          <path d="M-4 2.32q1 -.4 2 0t2 0t2 0t2 0" fill="none" stroke="#f4fde6" strokeWidth=".71" />
        </g>
        <g transform={"translate(" + YARD.join(" ") + ")"}>
          <title>Someday Yard</title>
          <circle r="3.51" fill="#fff6d5" stroke="#175e61" strokeWidth=".44" />
          <path
            d="M0 -1.3V2.35M-1.42 -.66H1.42M-2.03 .7Q0 4 2.03 .7"
            stroke="#185758"
            strokeWidth=".65"
            strokeLinecap="round"
            fill="none"
          />
          <circle cy="-1.75" r=".59" fill="none" stroke="#185758" strokeWidth=".55" />
          <text x="4.25" y="1.1" fill="#174b4b" fontSize="3" fontWeight="800">
            Yard
          </text>
        </g>
        <g transform={"translate(" + TREE.join(" ") + ")"}>
          <title>The Quiet Branch treehouse</title>
          <circle r="3.48" fill="#fff5d1" stroke="#205542" strokeWidth=".42" />
          <path d="M-1.97 -.4V1.5H1.97V-.4L0-1.7Z M-.44 1.5V2.78H.44V1.5" fill="#ab6239" />
          <path d="M-2.92 -.23L0-2.61L2.92-.23Z" fill="#1e836d" />
          <path d="M-.5 .19H.5V1.5H-.5Z" fill="#ffe187" />
        </g>
        {twins.map((t) => (
          <circle
            key={t.id}
            cx={t.x}
            cy={t.z}
            r="1.06"
            fill={t.id === "nori" ? "#007e83" : "#f2692e"}
            stroke="white"
            strokeWidth=".41"
          />
        ))}
        <g fill="#274e50" textAnchor="middle" fontSize="3.2" fontWeight="800">
          <text x="12" y="-36">
            N
          </text>
          <path d="M12 -35L14.4 -28L12 -30L9.6 -28Z" />
          <text x="-4" y="-13">
            Camp
          </text>
        </g>
      </svg>
      <p className="mt-2 text-[.77rem] text-ink-soft">
        Tap land to explore. The next chest is at <b>{site.name}</b>.{" "}
        {island.sim.playWeather ? "" : "Beach trips bring out the noon sun on your screen."}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" className={button + " bg-saffron"} onClick={() => go()}>
          <Compass size={16} /> Find treasure
        </button>
        <button type="button" className={button + " bg-white/50"} onClick={() => go(TIDELINE)}>
          <Mail size={16} /> Read a bottle
        </button>
      </div>
      <section
        className="mt-3 rounded-2xl border border-ink/20 bg-[#dbefe9] p-3"
        aria-label="Someday Yard"
      >
        <div className="flex items-center gap-1.5">
          <Anchor size={18} color="#176362" />
          <h3 className="font-story text-lg">Someday Yard</h3>
          <span className="ml-auto rounded-full bg-white/70 px-2 py-1 text-xs font-extrabold">
            {saved} / {PARTS.length}
          </span>
        </div>
        <p className="mt-1 text-[.8rem]">
          Nori drew a cabin with two bunks. Miso drew a bell between them. They’re saving what they
          can to mend the wreck and sail away together.
        </p>
        <div className="mt-2 flex gap-1.5">
          {KITS.map((k, j) => (
            <div key={k} className="flex-1">
              <p className="text-[.72rem] font-extrabold">{k}</p>
              <div className="mt-1 flex gap-0.5">
                {yard.slice(j * 3, j * 3 + 3).map((stamp, i) => (
                  <span
                    key={i}
                    className={
                      "h-1.5 flex-1 rounded-full " +
                      (stamp < 0
                        ? "bg-ink/15"
                        : kitReady(yard, j)
                          ? "bg-[#c27a1d]"
                          : "bg-[#0a7876]")
                    }
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        {saved === PARTS.length && (
          <p className="mt-2 text-[.78rem] font-bold">
            Four kits packed. The ship still needs repairs and a sea trial.
          </p>
        )}
        <details className="my-2 rounded-xl bg-white/50 px-2.5 py-2">
          <summary className="cursor-pointer text-[.8rem] font-extrabold">
            Repair list and the twins’ ideas
          </summary>
          {KITS.map((k, j) => (
            <section key={k} className="mt-2">
              <h4 className="text-[.76rem] font-extrabold text-[#145f60]">
                {k}
                {kitReady(yard, j) ? " · Ready" : ""}
              </h4>
              {PARTS.slice(j * 3, j * 3 + 3).map(([part, use], n) => {
                const found = yard[j * 3 + n]! >= 0;
                return (
                  <div key={part} className="mt-1 flex items-start gap-1.5 text-[.75rem]">
                    <span
                      className={
                        "mt-0.5 grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full " +
                        (found ? "bg-[#186961] text-white" : "border border-ink/35")
                      }
                    >
                      {found && <Check size={11} strokeWidth={3} />}
                    </span>
                    <div>
                      <b>{part}</b>
                      <span className="sr-only">{found ? " stowed" : " missing"}</span>
                      <br />
                      {use}
                    </div>
                  </div>
                );
              })}
            </section>
          ))}
        </details>
        <p className="my-2 text-[.77rem]">
          {drift.length ? (
            <>
              <b>On the sand</b> · {drift.map((f) => PARTS[f.part]![0].toLowerCase()).join(", ")}.
            </>
          ) : (
            "The next high tide will bring three more finds."
          )}{" "}
          High water comes at 08:00 and 20:00 on the island clock.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={button + " bg-saffron"}
            onClick={() => {
              island.play("salvage");
              close();
            }}
            disabled={!drift.length}
          >
            {drift.length ? "Search the shore" : "Waiting for tide"}
          </button>
          <button type="button" className={button + " bg-white/60"} onClick={() => go(YARD)}>
            Visit the yard
          </button>
        </div>
      </section>
      <section className="mt-3 rounded-2xl border border-ink/20 bg-[#e4efd7] p-3">
        <h3 className="font-story text-lg">The Quiet Branch</h3>
        <p className="mt-1 text-[.8rem]">
          At first they climbed up to look for a boat. Now the first thing Miso looks for is Nori.
        </p>
        <p className="my-2 text-[.78rem] font-extrabold">
          {loft.days} {loft.days === 1 ? "improvement" : "improvements"} ·{" "}
          {island.sim.treeDue ? "Today they’re making " : "Tomorrow they’ll make "}
          {nextAddition(loft.days)}.
        </p>
        <button type="button" className={button + " w-full bg-white/60"} onClick={() => go(TREE)}>
          <TentTree size={16} /> {island.sim.perch === "off" ? "Visit the treehouse" : "Climb down"}
        </button>
      </section>
      <p className="mt-3 flex items-center gap-1.5 font-bold">
        <TentTree size={16} />
        {f.visited.length} of 5 beaches · {f.boxes} {f.boxes === 1 ? "chest" : "chests"}
      </p>
      <p className="mt-1 text-[.78rem] text-ink-soft">
        {f.coins < 35
          ? "Every five coins light another lantern at camp."
          : "All seven lanterns are lit."}
      </p>
      <h3 className="font-story mt-4 border-t border-dashed border-ink/30 pt-3 flex items-center gap-2 text-lg">
        <Gem size={17} /> Pendants · {f.charms.length} of 6
      </h3>
      {!f.charms.length ? (
        <p className="mt-1">The first chest holds a pendant for each brother.</p>
      ) : (
        (["nori", "miso"] as const).map((who) => (
          <fieldset className="mt-2" key={who}>
            <legend className="text-[.83rem] font-bold">
              {TWIN_NAME[who]} · {JEWELS[f.worn[who]]?.[0] ?? "No pendant"}
            </legend>
            <div className="mt-1 flex gap-1 flex-wrap">
              {[...f.charms, -1].map((k) => (
                <button
                  key={k}
                  type="button"
                  title={JEWELS[k]?.[0] ?? "Take off"}
                  aria-label={TWIN_NAME[who] + " · " + (JEWELS[k]?.[0] ?? "Take off")}
                  aria-pressed={f.worn[who] === k}
                  className={
                    "press w-9 h-9 border rounded-full grid place-items-center " +
                    (f.worn[who] === k ? "border-ink bg-saffron" : "bg-white/55 border-ink/35")
                  }
                  onClick={() => island.wear(who, k)}
                >
                  {k < 0 ? "Off" : <Gem size={21} fill={JEWELS[k]![1]} strokeWidth={1.35} />}
                </button>
              ))}
            </div>
          </fieldset>
        ))
      )}
      <h3 className="font-story mt-4 flex items-center gap-2 border-t border-dashed border-ink/30 pt-3 text-lg">
        <Mail size={17} /> Letters · {f.notes.length} of {LETTERS.length}
      </h3>
      {!f.notes.length && <p className="mt-1">Watch for sea-green glass in the foam by camp.</p>}
      {[...f.notes].reverse().map((k) => (
        <blockquote key={k} className="mt-2 rounded-xl border border-ink/20 bg-white/45 p-3">
          <p className="font-story text-base italic">“{LETTERS[k]![1]}”</p>
          <footer className="mt-2 text-xs font-bold">— {LETTERS[k]![0]}</footer>
        </blockquote>
      ))}
    </section>
  );
}
export function DiscoveryCard({ island, open }: { island: Island; open: () => void }) {
  const j = island.sim.journey;
  if (j.phase !== "read" && j.phase !== "loot") return null;
  const note = j.phase === "read" ? LETTERS[j.letter] : null;
  return (
    <div
      data-hud-surface
      className="absolute inset-x-0 flex justify-center top-[max(4.6rem,env(safe-area-inset-top))] max-[395px]:right-[3.8rem] max-[395px]:left-3 z-10"
      role="status"
    >
      <button
        type="button"
        className="paper anim-rise pointer-events-auto max-h-[32dvh] overflow-y-auto rounded-2xl px-4 py-2 w-[min(89vw,24rem)] text-center leading-snug"
        onClick={open}
      >
        {note ? (
          <>
            <span className="font-story italic text-[.94rem]">“{note[1]}”</span>
            <span className="block mt-1 font-bold text-xs">— {note[0]} · All letters</span>
          </>
        ) : (
          <>
            <span className="block font-story">
              +{j.coins} coins at {j.name}
            </span>
            <span className="text-xs font-bold">
              {j.pair.map((k) => JEWELS[k]![0]).join(" & ")} · Try on
            </span>
          </>
        )}
      </button>
    </div>
  );
}
