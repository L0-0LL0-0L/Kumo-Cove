import { useEffect, useRef, useState } from "react";

import { Island } from "./island";

import { Hud } from "./Hud";
import { PandaFace } from "./icons";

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
      <h1 className="sr-only">Nori &amp; Miso: a living island</h1>
      <div ref={hostRef} className="absolute inset-0" />
      {!webgl && <Fallback />}
      {island && <Hud island={island} />}
    </main>
  );
}

/** Shown when WebGL is unavailable: a still illustration, while the simulation and journal carry on. */
function Fallback() {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      style={{
        background:
          "linear-gradient(to bottom, oklch(0.74 0.11 240), oklch(0.9 0.05 205) 46%, oklch(0.8 0.1 190) 46%, oklch(0.86 0.08 185) 60%, oklch(0.93 0.06 88) 60%, oklch(0.89 0.08 82))",
      }}
    >
      <div className="paper mx-4 max-w-sm rounded-3xl p-5 text-center">
        <div className="flex justify-center -space-x-2">
          <PandaFace twin="nori" size={64} />
          <PandaFace twin="miso" size={64} />
        </div>
        <h2 className="font-story mt-2 text-xl font-semibold">The island cannot be drawn here</h2>
        <p className="mt-2 text-sm leading-snug font-semibold text-ink-soft">
          This browser has 3D graphics turned off, so the beach stays out of sight. Nori and Miso
          are carrying on with their day all the same: the line below says what they are doing, and
          their journal is still being written.
        </p>
      </div>
    </div>
  );
}
