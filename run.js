import { loadBest, saveBest } from "./best.js";
import { birds, fences } from "./sprites.js";

// The hidden game: click the horse and it gallops left, faster and faster,
// until it hits something. Then it walks on until it finds the sheep again.
//
// The horse never moves sideways on screen. The world slides right past it, so
// when the sheep has slid back to its usual spot, everything is as it was.
// Distances are in drawn pixels, `up` and `lift` are heights above the ground.

const GRAVITY = 640;
const JUMP = 194; // about 29 pixels high, 0.6 seconds long
const DUCK_FALL = 3; // ducking in the air drops the horse this much faster
const JUMP_MEMORY = 0.12; // a jump pressed this early still counts on landing

const GAIN = 0.03; // share of the starting speed gained each second, forever
const BEST_KEY = "best-obstacles-cleared";
const BIRDS_FROM = 1.08; // times the starting speed
const TRIPLES_FROM = 1.4;

const between = (min, max) => min + Math.random() * (max - min);

// Hit areas, a little smaller than the drawings so near misses are misses.
// The horse's x is measured from its left edge.
const HEAD = { x: 2, width: 9, up: 16, height: 8 };
const LOW_HEAD = { x: -4, width: 12, up: 9, height: 6 };
const BODY = { x: 8, width: 19, up: 7, height: 7 };
const LEGS = { x: 10, width: 15, up: 0, height: 8 };

function hitArea({ kind, x, up }) {
  if (kind === "bird") return { x: x + 2, width: 7, up: up + 1, height: 4 };
  return { x: x + 1, width: fences[kind].width - 2, up: 0, height: fences[kind].height - 1 };
}

const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.up < b.up + b.height && b.up < a.up + a.height;

export class Run {
  speed = 0;
  travel = 0;
  lift = 0;
  stride = 0;
  low = false;
  sheepOffset = 0;
  obstacles = [];
  score = 0; // obstacles cleared
  best = loadBest(BEST_KEY);

  #state = "idle"; // then "running", "dazed", "walking" and back
  #base = 0;
  #rising = 0;
  #ducking = false;
  #jumpAsked = Infinity; // seconds since the last jump press
  #next = 0; // seconds until the next obstacle
  #dazed = 0;

  get idle() {
    return this.#state === "idle";
  }

  get playing() {
    return this.#state === "running";
  }

  get gait() {
    if (this.#state === "dazed") return "dazed";
    if (this.lift > 0) return "jump";
    return { idle: "stand", running: "run", walking: "walk" }[this.#state];
  }

  get rising() {
    return this.#rising > 0;
  }

  start(width) {
    if (!this.idle) return;
    this.#state = "running";
    // Narrow screens show less of what is coming, so they start slower.
    this.#base = 72 + Math.min(78, width * 0.24);
    this.speed = this.#base * 0.6;
    this.#next = 1.4;
    this.score = 0;
    this.#ducking = false;
    this.jump(); // over the sheep
  }

  jump() {
    if (this.playing) this.#jumpAsked = 0;
  }

  duck(on) {
    this.#ducking = on && this.playing;
  }

  // At high speed one screen refresh covers a lot of ground, so it is split
  // into small steps to keep obstacles from slipping through the horse.
  update(dt, spots) {
    const steps = Math.max(1, Math.ceil((this.speed * dt) / 4));
    for (let i = 0; i < steps; i++) this.#step(dt / steps, spots);
  }

  #step(dt, { horseX, sheepX }) {
    if (this.idle) return;

    if (this.playing) this.#gallop(dt);
    else if (this.#state === "dazed") this.#recover(dt, sheepX);

    this.#fall(dt);
    this.travel += this.speed * dt;
    this.sheepOffset += this.speed * dt;
    // Legs quicken with speed, up to what the eye can still follow.
    this.stride += dt * (this.playing ? Math.min(2.8, 1.5 + this.speed / 250) : 1.8);
    this.#moveObstacles(dt, horseX);

    if (this.playing && this.#crashedInto(horseX)) this.#crash();
    if (this.playing) this.#countCleared(horseX);
    if (this.#state === "walking" && this.sheepOffset >= 0) this.#rest();
  }

  #gallop(dt) {
    const { speed } = this;
    // A quick start, then a slow steady gain.
    const gain = speed < this.#base ? this.#base * 0.8 : this.#base * GAIN;
    this.speed = speed + gain * dt;

    this.#next -= dt;
    if (this.#next > 0) return;
    // The longest breathers get shorter as the run goes on. The shortest leaves
    // just enough time to land and jump again.
    const pace = this.speed / this.#base;
    this.#next = between(0.92, Math.max(1.2, 2.3 - pace * 0.4));
    this.#addObstacle();
  }

  #addObstacle() {
    const pace = this.speed / this.#base;
    if (pace > BIRDS_FROM && Math.random() < 0.4) {
      // Low birds must be jumped. High ones fly at head height: duck.
      const up = Math.random() < 0.5 ? 4 : 17;
      this.obstacles.push({ kind: "bird", x: -birds[0].width - 2, up, age: 0 });
      return;
    }
    const kinds = ["low", "high"];
    if (pace > BIRDS_FROM) kinds.push("wide");
    if (pace > TRIPLES_FROM) kinds.push("triple");
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    this.obstacles.push({ kind, x: -fences[kind].width - 2, up: 0, age: 0 });
  }

  #fall(dt) {
    this.#jumpAsked += dt;
    if (this.lift === 0 && this.playing && this.#jumpAsked < JUMP_MEMORY) {
      this.#rising = JUMP;
      this.#jumpAsked = Infinity;
    }
    if (this.lift > 0 || this.#rising > 0) {
      const gravity = GRAVITY * (this.#ducking ? DUCK_FALL : 1);
      this.lift = Math.max(0, this.lift + this.#rising * dt - (gravity * dt * dt) / 2);
      this.#rising = this.lift > 0 ? this.#rising - gravity * dt : 0;
    }
    this.low = this.#ducking && this.lift === 0;
  }

  #moveObstacles(dt, horseX) {
    for (const obstacle of this.obstacles) {
      obstacle.age += dt;
      obstacle.x += this.speed * dt;
      if (obstacle.kind !== "bird") continue;
      obstacle.x += this.#base * 0.1 * dt;
      // Once the run is over, birds fly off.
      if (!this.playing) {
        obstacle.x += 50 * dt;
        obstacle.up += 60 * dt;
      }
    }
    this.obstacles = this.obstacles.filter(({ x, up }) => x < horseX + 80 && up < 400);
  }

  // A point for each fence or bird, once it is behind the horse's legs.
  #countCleared(horseX) {
    for (const obstacle of this.obstacles) {
      if (obstacle.cleared || obstacle.x < horseX + LEGS.x + LEGS.width) continue;
      obstacle.cleared = true;
      this.score += 1;
    }
  }

  #crashedInto(horseX) {
    const parts = this.low ? [LOW_HEAD, BODY, LEGS] : [HEAD, BODY, LEGS];
    const horse = parts.map((part) => ({ ...part, x: part.x + horseX, up: part.up + this.lift }));
    const hit = this.obstacles.find((obstacle) => horse.some((part) => overlaps(part, hitArea(obstacle))));
    if (hit && hit.kind !== "bird") hit.fallen = true;
    return Boolean(hit);
  }

  #crash() {
    if (this.score > this.best) {
      this.best = this.score;
      saveBest(BEST_KEY, this.best);
    }
    this.#state = "dazed";
    this.#dazed = 0.7;
    this.#ducking = false;
    this.speed = 0;
    // Clear the way for the walk back.
    this.obstacles = this.obstacles.filter(({ kind, fallen, x }) => kind === "bird" || fallen || x > 0);
    for (const obstacle of this.obstacles) if (obstacle.kind !== "bird") obstacle.fallen = true;
  }

  #recover(dt, sheepX) {
    this.#dazed -= dt;
    if (this.#dazed > 0 || this.lift > 0) return;
    this.#state = "walking";
    // A sheep appears just off the left edge.
    this.sheepOffset = -sheepX - 34;
    this.speed = Math.max(20, -this.sheepOffset / 7);
  }

  #rest() {
    this.#state = "idle";
    this.speed = 0;
    this.sheepOffset = 0;
    this.obstacles = [];
  }
}
