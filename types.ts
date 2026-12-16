// The swish event identifies a trick without tying the simulation to an audio device.
export type TwinId = "nori" | "miso";
export type Posture = "stand" | "sit" | "curl";
export type Gesture =
  | "none"
  | "climb"
  | "join"
  | "horizon"
  | "paddle"
  | "splash"
  | "wave"
  | "hug"
  | "ready"
  | "windup"
  | "throw"
  | "catch"
  | "pluckStick"
  | "duel"
  | "lower"
  | "hold"
  | "bend"
  | "pluck"
  | "dig"
  | "show"
  | "eat"
  | "give"
  | "cup"
  | "warm"
  | "cheer"
  | "tag"
  | "point"
  | "startle"
  | "giggle"
  | "stir"
  | "stretch";
export type LookMode = "ahead" | "brother" | "viewer" | "orange" | "point";
export type Reaction = "none" | "shy" | "hop" | "sleepy";
export type Carry = "none" | "bamboo" | "stick" | "cup";

export interface Needs {
  hunger: number;
  energy: number;
  warmth: number;
  play: number;
  bond: number;
}

export interface Twin {
  id: TwinId;
  x: number;
  z: number;
  heading: number;
  speed: number;
  stride: number;
  posture: Posture;
  gesture: Gesture;
  gestureT: number;
  /** 0 at the surface, 1 at the bottom of a duck dive. */
  dive: number;
  look: LookMode;
  lookX: number;
  lookY: number;
  lookZ: number;
  /** Sideways lean toward the brother while snuggling: -1 left .. 1 right. */
  lean: number;
  carry: Carry;
  reaction: Reaction;
  reactionT: number;
  needs: Needs;
}

export interface Orange {
  mode: "held" | "air" | "rest";
  holder: TwinId;
  from: TwinId;
  to: TwinId;
  t: number;
  dur: number;
  peak: number;
  fumble: boolean;
  /** Resting place, or where a fumbled throw will land. */
  x: number;
  z: number;
}

export type Invitation = "salvage" | "treehouse" | "explore" | "bottle" | "birds" | "duel";
export type ActivityId =
  | "salvage"
  | "treehouse"
  | "explore"
  | "bottle"
  | "duel"
  | "birds"
  | "plant"
  | "patch"
  | "swim"
  | "toss"
  | "tag"
  | "comb"
  | "bamboo"
  | "rain"
  | "fire"
  | "sleep"
  | "bell"
  | "arches"
  | "rest"
  | "interlude";

export interface Memory {
  id: number;
  at: number;
  day: number;
  hour: number;
  who: TwinId;
  kind: string;
  text: string;
}

export type SimEvent =
  | { type: "swish"; index: number }
  | { type: "splash"; who: TwinId }
  | { type: "bell"; count: number }
  | { type: "catch" }
  | { type: "tag" }
  | { type: "poke"; who: TwinId }
  | { type: "wood"; sound: "snap" | "tap"; index: number }
  | { type: "chirp"; call: "arrive" | "answer" | "farewell" }
  | { type: "discovery"; kind: "coins" | "letter" }
  | { type: "memory" };
