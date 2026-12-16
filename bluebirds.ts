// A bird can lift off in response to a nearby cub or another bird taking flight.
/** A small flock that gives ground when the cubs approach. Coordinates use the same
 * terrain as the brothers. Flight and pursuit both run without a renderer. */
import { BLUEBIRD_BEACH as beach, heightAt } from "./world";
import { clamp, dampAngle, dist, lerp, smoothstep, TAU } from "./mathx";
import type { Twin } from "./types";

type Motion = "arriving" | "perched" | "hop" | "flutter" | "leaving" | "away";
export class Bluebird {
  x = 0;
  z = 0;
  y = 0;
  lift = 0;
  heading = 0;
  bank = 0;
  pitch = 0;
  spread = 0;
  wing = 0;
  peck = 0;
  glance = 0;
  motion: Motion = "away";
  leg = 0;
  timer = 0;
  private fx = 0;
  private fz = 0;
  private fy = 0;
  private tx = 0;
  private tz = 0;
  private span = 1;
  private side = 1;
  private hopped = false;
  private wingTime = 0;
  constructor(readonly index: number) {}
  private place(leg: number) {
    const pos = beach.turns[leg]!,
      offset = beach.spreads[leg]![this.index]!;
    this.tx = (pos[0] + offset[0]) * this.side;
    this.tz = pos[1] + offset[1];
  }
  private move(m: Motion, duration: number) {
    this.motion = m;
    this.timer = 0;
    this.span = duration;
    this.fx = this.x;
    this.fz = this.z;
    this.fy = this.y;
  }
  arrive(side: number) {
    this.side = side;
    this.leg = 0;
    this.place(0);
    this.x = this.tx - side * (3.8 + 0.35 * this.index);
    this.z = this.tz - 4.4 + this.index * 0.28;
    this.lift = 3.7 + this.index * 0.28;
    this.y = heightAt(this.x, this.z) + this.lift;
    this.heading = Math.atan2(this.tx - this.x, this.tz - this.z);
    this.wingTime = this.index * 2;
    this.peck = this.glance = this.bank = this.pitch = 0;
    this.spread = 1;
    this.hopped = false;
    this.move("arriving", 2.3 + this.index * 0.235);
  }
  depart() {
    if (this.motion === "away" || this.motion === "leaving") return;
    this.tx = this.x + this.side * (4.1 + 1.18 * this.index);
    this.tz = this.z - 3.8 + this.index * 1.9;
    this.move("leaving", 3.25 + 0.16 * this.index);
  }
  private land() {
    this.hopped = this.motion === "hop";
    this.motion = "perched";
    this.timer = 0;
    this.x = this.tx;
    this.z = this.tz;
    this.y = heightAt(this.x, this.z);
    this.lift = this.spread = this.pitch = this.bank = 0;
  }
  step(dt: number, twins: readonly Twin[], age: number, chasing: boolean, follow: boolean) {
    if (this.motion === "away") return;
    this.timer += dt;
    const i = this.index,
      t = this.timer;
    this.wingTime += dt * TAU * (this.motion === "leaving" ? 6.3 : 4.75 + 0.2 * i);
    this.wing = Math.sin(this.wingTime);
    if (this.motion === "perched") {
      const near = Math.min(...twins.map((w) => dist(this.x, this.z, w.x, w.z)));
      const alert = chasing && (near < 1.05 + 0.07 * i || follow);
      this.heading = dampAngle(this.heading, (1 - i) * 0.69 + Math.sin(age * 2 + i) * 0.31, 4, dt);
      this.glance = 0.43 * Math.sin(age * 3.6 + i * 2);
      this.peck = Math.max(0, Math.sin(6.2 * age + 2.15 * i)) ** 4;
      if (chasing && ((alert && t > 0.115) || t > (this.leg === 0 ? 3.6 : 2.32) + 0.18 * i)) {
        if (this.leg === beach.turns.length - 1) {
          this.depart();
          return;
        }
        this.place(++this.leg);
        this.move(
          "flutter",
          0.78 + 0.09 * ((i + this.leg) % 3) + 0.056 * dist(this.tx, this.tz, this.x, this.z),
        );
      } else if (!this.hopped && t > 0.44 + 0.12 * i) {
        this.tx = this.x + 0.115 * Math.sin(this.heading + i);
        this.tz = this.z + 0.105;
        this.move("hop", 0.29);
      }
      return;
    }
    const u = clamp(t / this.span),
      arriving = this.motion === "arriving",
      leaving = this.motion === "leaving",
      hop = this.motion === "hop";
    const s = arriving ? 1 - (1 - u) ** 1.72 : leaving ? u * (0.45 + 0.55 * u) : u;
    const arc = 4 * u * (1 - u),
      bend = hop ? 0 : Math.sin(u * Math.PI) * this.side * (arriving ? -0.47 : (i - 1) * 0.34);
    const x = lerp(this.fx, this.tx, s) + bend;
    const z = lerp(this.fz, this.tz, s) + bend * 0.47;
    if (!hop) this.heading = dampAngle(this.heading, Math.atan2(x - this.x, z - this.z), 13, dt);
    this.x = x;
    this.z = z;
    const ground = heightAt(x, z);
    if (arriving) this.y = lerp(heightAt(this.tx, this.tz), this.fy, (1 - u) ** 1.62) + 0.1 * arc;
    else if (leaving) this.y = this.fy + (4.6 + 0.42 * i) * u + 0.23 * Math.sin(3 * Math.PI * u);
    else this.y = ground + arc * (hop ? 0.105 : 0.39 + 0.1 * i);
    // Rise over a brother who cuts across a flight path.
    if (!hop) {
      const gap = Math.min(...twins.map((t) => dist(x, z, t.x, t.z)));
      const clear = 1 - smoothstep(0.38, 1.18, gap);
      const pass = leaving
        ? smoothstep(0, 0.13, u)
        : smoothstep(0, 0.21, u) * smoothstep(0, 0.22, 1 - u);
      this.y = Math.max(this.y, ground + 1.24 * clear * pass);
    }
    this.y = Math.max(this.y, ground);
    this.lift = this.y - ground;
    this.peck *= Math.exp(-dt * 15);
    this.glance *= Math.exp(-dt * 9);
    this.bank = hop ? 0 : -bend * 0.62;
    this.spread = hop
      ? 0.15 * arc
      : leaving
        ? Math.min(1, this.spread + dt * 10)
        : smoothstep(0, 0.12, 1 - u) * (arriving ? 1 : smoothstep(0, 0.085, u));
    this.pitch = hop
      ? 0
      : leaving
        ? -0.42 * smoothstep(0, 0.13, u)
        : arriving
          ? 0.22 * (1 - u)
          : 0.48 * (u - 0.5);
    if (u >= 1) {
      if (leaving) this.motion = "away";
      else this.land();
    }
  }
}
export class BluebirdFlock {
  readonly birds = [new Bluebird(0), new Bluebird(1), new Bluebird(2)] as const;
  age = 0;
  chasing = false;
  private lead = 0;
  private since = 0;
  get visible() {
    return this.birds.some((b) => b.motion !== "away");
  }
  get departing() {
    return this.birds.every((b) => b.motion === "leaving" || b.motion === "away");
  }
  start(side: number) {
    this.age = this.lead = this.since = 0;
    this.chasing = false;
    for (const bird of this.birds) bird.arrive(side);
  }
  flyAway() {
    this.chasing = false;
    for (const bird of this.birds) bird.depart();
  }
  step(dt: number, twins: readonly Twin[]) {
    if (!this.visible) return;
    this.age += dt;
    // A startled bird alerts its neighbours. Keep short individual delays.
    const last = beach.turns.length;
    for (const bird of this.birds) {
      const leg = bird.motion === "leaving" || bird.motion === "away" ? last : bird.leg;
      if (leg > this.lead) {
        this.lead = leg;
        this.since = this.age;
      }
    }
    for (const bird of this.birds) {
      const follow = bird.leg < this.lead && this.age - this.since > 0.19 + 0.048 * bird.index;
      bird.step(dt, twins, this.age, this.chasing, follow);
    }
  }
}
