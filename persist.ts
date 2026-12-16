// Save only this device’s visit. A browser save has no authority over the hosted worker.
/** Local persistence for world time, needs and memories. Browser-only callers. */
import { SAVE_VERSION, type SaveData } from "./sim";

const KEY = "bellwake-island-save";

export function loadSave(storage: Pick<Storage, "getItem">): SaveData | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SaveData>;
    if (
      data.v !== SAVE_VERSION ||
      !Number.isFinite(data.savedAt) ||
      !Number.isFinite(data.worldSeconds) ||
      (data.worldSeconds ?? -1) < 0 ||
      !data.needs ||
      ![data.needs.nori, data.needs.miso].every(
        (n) =>
          n &&
          [n.hunger, n.warmth, n.energy, n.play, n.bond].every(
            (v) => Number.isFinite(v) && v >= 0 && v <= 1,
          ),
      ) ||
      !Array.isArray(data.memories) ||
      !data.memories.every(
        (m) =>
          m &&
          (m.who === "nori" || m.who === "miso") &&
          typeof m.text === "string" &&
          [m.day, m.id, m.hour, m.at].every(Number.isFinite),
      ) ||
      !data.counters ||
      !Object.values(data.counters).every(Number.isFinite)
    ) {
      return null;
    }
    return data as SaveData;
  } catch {
    return null;
  }
}

export function writeSave(storage: Pick<Storage, "setItem">, data: SaveData): void {
  try {
    storage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage may be full or disabled; the island simply will not remember this visit.
  }
}
