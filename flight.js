import { loadBest, saveBest } from "./best.js";
import { cloud, hangings, smallStar } from "./sprites.js";

// The other hidden game: click the sheep and it grows wings and flies left,
// flap by flap, over rain clouds and under stars that hang from the sky.
//
// The sheep never moves sideways on screen; the world slides right past it.
// Distances are in drawn pixels. `lift` and `up` are heights above the ground.

const BEST_KEY = "best-flight";

const GRAVITY = 680;
const FLAP = 162; // about 19 pixels up
const CLIMB = 190; // steady pace of the take-off, up to the middle of the sky
const CLIMB_BEAT = 0.2; // seconds per wing beat on the way
const FASTEST_FALL = 260;

// One wing beat: a quick push down, a softer recovery. Each entry is the time
// it lasts until, in seconds after the flap.
const BEAT = [
  [0.03, "level"],
  [0.07, "low"],
  [0.15, "down"],
  [0.2, "low"],
  [0.26, "level"],
  [0.33, "raised"],
];
const FLUTTER = ["raised", "up", "raised", "level", "low", "level"];

const SPROUT_TIME = 0.9;
const DAZED_TIME = 0.6;
const HORSE_PACE = 26;
const SHEEP_TALL = 20;

const between = (min, max) => min + Math.random() * (max - min);

// Hit areas, a little smaller than the drawings so near misses are misses.
const SHEEP = [
  { x: 2, width: 8, up: 10, height: 7 },
  { x: 7, width: 15, up: 3, height: 10 },
];

// Two small stars hang beside the big one, this far from the middle and up.
export const SIDES = [
  { aside: -12, higher: 3 },
  { aside: 12, higher: 2 },
];

function hitAreas({ x, low, high, hanging }) {
  const middle = x + cloud.width / 2;
  const { width, height } = hangings[hanging];
  return [
    { x: x + 4, width: cloud.width - 8, up: low - 10, height: 8 }, // cloud
    { x: x + 5, width: cloud.width - 10, up: 0, height: low - 10 }, // its rain
    { x: middle - width / 2 + 3, width: width - 6, up: high + 2, height: height - 3 },
    { x: middle - 1, width: 2, up: high, height: 1000 }, // the string
    ...SIDES.map(({ aside, higher }) => ({
      x: middle + aside - smallStar.width / 2 + 1,
      width: smallStar.width - 2,
      up: high + higher + 1,
      height: 1000, // with its string
    })),
  ];
}

const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.up < b.up + b.height && b.up < a.up + a.height;

export class Flight {
  speed = 0;
  travel = 0;
  lift = 0;
  score = 0; // clouds passed
  best = loadBest(BEST_KEY);
  obstacles = [];
  feathers = [];
  horseOffset = 0;
  horseStride = 0;
  grown = 1; // how much of the sheep's grass has grown back

  // The rainbow: heights the sheep has been at, and how far ago each was.
  trail = [];
  flown = 0;

  #state = "idle"; // "sprouting", "flying", "falling", "waiting" and back
  #time = 0; // seconds in this state
  #cruise = 0;
  #rising = 0;
  #climbing = false;
  #first = true;
  #sinceFlap = 0;
  #gap = 0;
  #middle = 0; // height of the last gap
  #next = 0; // pixels until the next obstacle

  get idle() {
    return this.#state === "idle";
  }

  get playing() {
    return this.#state === "sprouting" || this.#state === "flying";
  }

  get hurt() {
    return this.#state === "falling";
  }

  get horseReturning() {
    return this.#state === "waiting" && this.horseOffset > 0;
  }

  // How far the starting spot has slid away.
  get sinceTakeOff() {
    return this.horseOffset;
  }

  // Which wings to draw, if any.
  get wings() {
    if (this.#state === "sprouting") {
      if (this.#time < 0.25) return "bud";
      return FLUTTER[Math.floor((this.#time - 0.25) * 14) % FLUTTER.length];
    }
    if (this.#state !== "flying") return null;
    const beat = BEAT.find(([until]) => this.#sinceFlap < until);
    if (beat) return beat[1];
    // Held high to glide, trembling faster the faster it drops.
    const pace = this.#rising < -120 ? 14 : 7;
    return Math.floor(this.#time * pace) % 2 ? "raised" : "up";
  }

  #enter(state) {
    this.#state = state;
    this.#time = 0;
  }

  start(width, sky) {
    if (!this.idle) return;
    this.#enter("sprouting");
    this.#cruise = 66 + Math.min(40, width * 0.13);
    // Slower flights spend longer inside a gap, so theirs are a little wider.
    this.#gap = 38 + (106 - this.#cruise) * 0.1;
    this.#middle = Math.max(this.#lowest, sky / 2); // where the take-off ends
    this.score = 0;
    this.trail = [];
    this.flown = 0;
  }

  get #lowest() {
    return this.#gap / 2 + 24;
  }

  flap() {
    if (this.#state !== "flying" || this.#climbing) return;
    this.#rising = FLAP;
    this.#sinceFlap = 0;
  }

  // sky is the height from the ground to the top of the screen.
  update(dt, { horseX, sheepX, width, sky }) {
    // Feathers may still be in the air when everything else is back in place.
    this.#moveFeathers(dt);
    if (this.idle) return;
    this.#time += dt;
    this.#sinceFlap += dt;
    this.travel += this.speed * dt;
    this.flown += this.#cruise * dt;

    if (this.#state === "sprouting" && this.#time > SPROUT_TIME) {
      this.#enter("flying");
      this.speed = this.#cruise;
      this.#climbing = true;
      // The first gap reaches the sheep a moment after it stops climbing.
      const settled = sky / 2 / CLIMB + 1.3;
      this.#next = Math.max(30, this.speed * settled - sheepX);
      this.#first = true;
      this.#sinceFlap = 0;
    } else if (this.#state === "flying") {
      this.#fly(dt, sheepX, sky);
    } else if (this.#state === "falling") {
      this.#fall(dt, horseX, width);
    } else if (this.#state === "waiting") {
      this.#wait(dt);
    }

    this.trail = this.trail.filter((point) => sheepX + this.flown - point.at < width);
  }

  #fly(dt, sheepX, sky) {
    this.horseOffset += this.speed * dt;
    if (this.#climbing) {
      this.#rising = CLIMB;
      if (this.#sinceFlap > CLIMB_BEAT) this.#sinceFlap = 0;
      // Let go a little early: it still coasts up the last stretch.
      const coast = CLIMB ** 2 / (2 * GRAVITY);
      this.#climbing = this.lift + coast < sky / 2 - SHEEP_TALL / 2;
    } else {
      this.#rising = Math.max(-FASTEST_FALL, this.#rising - GRAVITY * dt);
    }
    this.lift += this.#rising * dt;
    if (this.lift > sky - SHEEP_TALL) {
      this.lift = sky - SHEEP_TALL;
      this.#rising = Math.min(0, this.#rising);
    }

    const lastPoint = this.trail.at(-1);
    if (!lastPoint || this.flown - lastPoint.at >= 3) {
      this.trail.push({ at: this.flown, lift: this.lift, wave: Math.floor(this.flown / 6) % 2 === 1 });
    }

    this.#next -= this.speed * dt;
    if (this.#next <= 0) this.#addObstacle(sheepX, sky);
    for (const obstacle of this.obstacles) {
      obstacle.x += this.speed * dt;
      if (!obstacle.cleared && obstacle.x + cloud.width / 2 > sheepX + 22) {
        obstacle.cleared = true;
        this.score += 1;
      }
    }
    this.obstacles = this.obstacles.filter(({ x }) => x < sheepX + 200);

    if (this.lift <= 0 || this.#hitSomething(sheepX)) this.#fail(sheepX);
  }

  #addObstacle(sheepX, sky) {
    this.#next = this.#cruise * between(1.12, 1.25);
    const highest = Math.max(this.#lowest, sky - this.#gap / 2 - 24);
    // Never further from the last gap than the sheep can climb or drop, with
    // less change on narrow screens, where the next gap shows up late.
    // The first is level with the end of the take-off, give or take.
    const change = this.#first ? 12 : Math.min(this.#cruise * 0.65, sheepX * 0.85);
    this.#first = false;
    const middle = between(
      Math.max(this.#lowest, this.#middle - change),
      Math.min(highest, this.#middle + change),
    );
    this.#middle = middle;
    this.obstacles.push({
      x: -cloud.width - 2,
      low: middle - this.#gap / 2,
      high: middle + this.#gap / 2,
      hanging: Math.random() < 0.65 ? "star" : "moon",
      raining: true,
    });
  }

  #hitSomething(sheepX) {
    const sheep = SHEEP.map((part) => ({ ...part, x: part.x + sheepX, up: part.up + this.lift }));
    return this.obstacles.some((obstacle) =>
      hitAreas(obstacle).some((area) => sheep.some((part) => overlaps(part, area))),
    );
  }

  #fail(sheepX) {
    this.#enter("falling");
    this.lift = Math.max(0, this.lift);
    this.#rising = 60;
    this.speed = 0;
    this.grown = 0;
    if (this.score > this.best) {
      this.best = this.score;
      saveBest(BEST_KEY, this.best);
    }
    // The wings come apart, and the sky clears of obstacles.
    this.feathers = Array.from({ length: 9 }, () => ({
      x: sheepX + between(8, 24),
      up: this.lift + between(8, 20),
      drift: between(-14, 14),
      age: between(0, 3),
    }));
    for (const obstacle of this.obstacles) obstacle.raining = false;
  }

  #moveFeathers(dt) {
    for (const feather of this.feathers) {
      feather.age += dt;
      feather.x += (feather.drift + Math.sin(feather.age * 5) * 14) * dt;
      feather.up -= 24 * dt;
    }
    this.feathers = this.feathers.filter(({ up }) => up > 0);
  }

  #clearObstacles(dt) {
    for (const obstacle of this.obstacles) {
      obstacle.x -= 170 * dt; // clouds blow away
      obstacle.high += 260 * dt; // stars are pulled up
    }
    this.obstacles = this.obstacles.filter(({ x, high }) => x > -cloud.width || high < 600);
  }

  #fall(dt, horseX, width) {
    this.#clearObstacles(dt);
    if (this.lift > 0) {
      this.#rising = Math.max(-FASTEST_FALL, this.#rising - GRAVITY * dt);
      this.lift = Math.max(0, this.lift + this.#rising * dt);
      this.#time = 0;
      return;
    }
    if (this.#time < DAZED_TIME) return;
    this.#enter("waiting");
    // The horse comes in from the right edge, if it had been left behind.
    this.horseOffset = Math.min(this.horseOffset, width - horseX + 8);
  }

  #wait(dt) {
    this.#clearObstacles(dt);
    this.grown = Math.min(1, this.grown + dt / 1.2);
    this.horseOffset = Math.max(0, this.horseOffset - HORSE_PACE * dt);
    this.horseStride += 1.6 * dt;
    if (this.horseOffset > 0 || this.grown < 1) return;
    this.#enter("idle");
    this.obstacles = [];
    this.trail = [];
  }
}
