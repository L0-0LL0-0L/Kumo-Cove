import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Island } from "./island";

import { Hud } from "./Hud";
import dawn from "./dawn.webp";
import morning from "./morning.webp";
import game from "./game.webp";
import evening from "./evening.webp";
import dark from "./dark.webp";
import rainy from "./rainy.webp";
import swimmer from "./swimmer.webp";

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
  const scene =
    s.activity === "swim" && s.weather !== "rain"
      ? swimmer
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
        alt="Nori and Miso on Bellwake Island"
        draggable={false}
      />
      <details className="paper absolute left-3 top-[4.2rem] z-[2] max-w-60 rounded-2xl px-3 py-1.5 text-xs font-bold">
        <summary className="cursor-pointer">Illustrated view</summary>
        <p className="max-w-52 py-2 font-semibold">
          The island clock and conversations are running. These pictures follow the sky and the
          twins’ swim. Turn on WebGL 2 in your browser for the moving 3D island.
        </p>
      </details>
    </div>
  );
}
