// These scenes pair with the same running simulation used by the 3D view.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Island } from "./island";

import { Hud } from "./Hud";
import washedAshore from "./washedAshore.webp";
import carryHome from "./carryHome.webp";
import firstPlank from "./firstPlank.webp";
import fourPennants from "./fourPennants.webp";
import branchClimb from "./branchClimb.webp?inline";
import branchBuild from "./branchBuild.webp";
import branchSunset from "./branchSunset.webp";
import branchDay from "./branchDay.webp";
import branchNight from "./branchNight.webp";
import dawn from "./dawn.webp";
import morning from "./morning.webp";
import game from "./game.webp";
import evening from "./evening.webp";
import dark from "./dark.webp";
import rainy from "./rainy.webp";
import swimmer from "./swimmer.webp";

import treasureRidge from "./treasureRidge.webp";
import treasureDig from "./treasureDig.webp";
import treasureGold from "./treasureGold.webp";
import treasureWear from "./treasureWear.webp";
import treasureTide from "./treasureTide.webp";
import treasureLetter from "./treasureLetter.webp";
import treasureDive from "./treasureDive.webp";
import treasureRise from "./treasureRise.webp";
import birdLanding from "./birdLanding.webp";
import birdRace from "./birdRace.webp";
import birdFlight from "./birdFlight.webp";
import bambooGrove from "./bambooGrove.webp";
import bambooCarry from "./bambooCarry.webp";
import bambooFlip from "./bambooFlip.webp";
import bambooTwist from "./bambooTwist.webp";
import bambooMirror from "./bambooMirror.webp";
import bambooLeap from "./bambooLeap.webp";
import bambooPlay from "./bambooPlay.webp";
import bambooLaugh from "./bambooLaugh.webp";

/** Client-only shell: mounts the WebGL island into a container and lays the HUD over it. */
export function IslandApp() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [island, setIsland] = useState<Island | null>(null);
  const [webgl, setWebgl] = useState(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const instance = new Island();
    setWebgl(instance.mount(host));
    setIsland(instance);
    return () => {
      instance.dispose();
      setIsland(null);
    };
  }, []);

  return (
    <main className="fixed inset-0 h-dvh w-full overflow-hidden bg-[oklch(0.86_0.06_215)]">
      <h1 className="sr-only">Kumo Cove · Nori &amp; Miso on Bellwake Island</h1>
      <div ref={hostRef} className="absolute inset-0" />
      {island && !webgl && <Fallback island={island} />}
      {island && <Hud island={island} />}
    </main>
  );
}

/** The same simulation, clock and conversation stay live without a GPU.
 * These original stills are taken from the 3D scene and carry no interface. */
function Fallback({ island }: { island: Island }) {
  const s = useSyncExternalStore(island.subscribe, island.getState, island.getState);
  const { flock, gamePhase, gameTime: beat } = island.sim;
  const { journey: j } = island.sim;
  const depth = Math.max(...island.sim.twins.map((t) => t.dive));
  const { perch, haul } = island.sim;
  const playing =
    haul.phase !== "off" ||
    perch !== "off" ||
    j.busy ||
    s.activity === "swim" ||
    s.activity === "duel" ||
    s.activity === "birds";
  const scene =
    haul.phase !== "off"
      ? haul.phase === "search" || haul.phase === "inspect"
        ? washedAshore
        : haul.phase === "lift" || haul.phase === "carry"
          ? carryHome
          : island.sim.life.yard.every((n) => n >= 0)
            ? fourPennants
            : firstPlank
      : perch !== "off"
        ? perch === "quiet"
          ? s.hour < 5.4 || s.hour >= 20.6
            ? branchNight
            : s.hour >= 16.5 || s.hour < 7.5
              ? branchSunset
              : branchDay
          : perch === "work" || perch === "settle"
            ? branchBuild
            : branchClimb
        : s.activity === "explore"
          ? j.phase === "loot"
            ? j.age < 2
              ? treasureGold
              : treasureWear
            : j.phase === "dig" || j.phase === "opening"
              ? treasureDig
              : treasureRidge
          : s.activity === "bottle"
            ? j.phase === "read"
              ? treasureLetter
              : treasureTide
            : s.activity === "duel"
              ? gamePhase === "grove"
                ? bambooGrove
                : gamePhase === "carry"
                  ? bambooCarry
                  : gamePhase === "laugh"
                    ? bambooLaugh
                    : gamePhase === "taps" && beat > 1.93 && beat < 3.01
                      ? bambooLeap
                      : gamePhase === "taps" && beat > 4.18 && beat < 5.55
                        ? bambooFlip
                        : gamePhase === "taps" && beat > 6.96 && beat < 8.32
                          ? bambooTwist
                          : gamePhase === "taps" && beat > 9.72 && beat < 11.12
                            ? bambooMirror
                            : bambooPlay
              : s.activity === "birds"
                ? !flock.visible || !flock.chasing
                  ? birdLanding
                  : flock.departing
                    ? birdFlight
                    : birdRace
                : s.activity === "swim" && s.weather !== "rain"
                  ? depth > 0.79
                    ? treasureDive
                    : depth > 0.25
                      ? treasureRise
                      : swimmer
                  : s.weather === "rain"
                    ? rainy
                    : s.hour < 5.4 || s.hour >= 20.6
                      ? dark
                      : s.hour < 8
                        ? dawn
                        : s.hour >= 17
                          ? evening
                          : s.hour < 11
                            ? morning
                            : game;
  return (
    <div className="cove-still absolute inset-0 overflow-hidden">
      <img
        className="h-full w-full object-cover"
        src={scene}
        alt={playing ? s.sentence : "Nori and Miso on Bellwake Island"}
        draggable={false}
      />
      <details
        hidden={j.phase === "read" || j.phase === "loot"}
        className="paper absolute left-3 top-[4.2rem] z-[2] max-w-60 rounded-2xl px-3 py-1.5 text-xs font-bold"
      >
        <summary className="cursor-pointer">Illustrated view</summary>
        <p className="max-w-52 py-2 font-semibold">
          The island clock and conversations are running. These pictures follow the sky, swims and
          beach games. The yard pictures show example finds. Open Map &amp; finds to see exactly
          what’s on the shelves. Turn on WebGL 2 in your browser for the moving 3D island.
        </p>
      </details>
    </div>
  );
}
