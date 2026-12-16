// Check the portrait geometry independently from the rest of the animated rig.
import { describe, it, expect } from "vitest";
import { buildHead } from "./portrait";

// Guard against flipping the winding for a single cheek. With the normal
// one-sided material the reversed patch disappears from every front view.
describe.each(["nori", "miso"] as const)("%s's facial markings", (name) => {
  it("has an outward-facing dark patch on each side of the face", () => {
    const geometry = buildHead(name);
    try {
      const p = geometry.getAttribute("position");
      const colour = geometry.getAttribute("color");
      const normals = geometry.getAttribute("normal");
      let left = 0,
        right = 0;
      for (let i = 0; i < p.count; i += 3) {
        const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
        if (Math.abs(x) < 0.055 || p.getZ(i) < 0.14 || colour.getX(i) > 0.1) continue;
        const dot = x * normals.getX(i) + p.getY(i) * normals.getY(i) + p.getZ(i) * normals.getZ(i);
        expect(dot).toBeGreaterThan(0);
        if (x < 0) left++;
        else right++;
      }
      expect(left).toBeGreaterThan(25);
      expect(right).toBeGreaterThan(25);
    } finally {
      geometry.dispose();
    }
  });
});
