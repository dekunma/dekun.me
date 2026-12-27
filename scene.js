import { Flight, SIDES } from "./flight.js";
import { Run } from "./run.js";
import { bead, birds, cloud, fallenFence, fences, flowers, hangings, Horse, onRainier, rainier, Sheep, smallStar } from "./sprites.js";
import { mix, Theme } from "./theme.js";
import { Tilt } from "./tilt.js";

// Everything is drawn on a coarse grid and scaled up, so one "pixel" here is
// several real ones. Depth is stored as `near`: 1 is right at the camera and
// values towards 0 are far away. It drives the size, speed, brightness,
// landing spot and sideways shift of the rain. The ground and the animals
// stay where they are when the camera moves, and only scroll during a game.

const FARTHEST = 0.14;
const IN_FRONT_OF_WORDS = 0.86;
const ANIMALS = 0.5;

const WIND = 0.7; // how much a game drags the rain sideways
const SLOW = 0.05; // fraction of normal speed while a word is hovered
const RAINBOW = ["#ff5a5f", "#ff9f45", "#ffe05c", "#5fd068", "#4aa8ff", "#a06bff"];
const DAY_RAIN = 0.5; // how much of the night's rain also falls by day
// Far to near.
const NIGHT = {
  rain: ["#1a2230", "#283448", "#3f506a", "#667d9c", "#a3b9d4"],
  downpour: ["#4f7fd6", "#86b1ff"],
  grass: ["#14251c", "#1d3828", "#2b5239"],
};
const DAY = {
  rain: ["#b2d8f3", "#9accf0", "#82beec", "#6bafe7", "#569fe0"],
  downpour: ["#3f86e0", "#62a4f0"],
  grass: ["#84bd6c", "#6fae5b", "#5c9d4e"],
};
// Top to bottom.
const DAY_SKY = ["#93cdf6", "#e9f6fd"];
const FAR_HILLS = ["#c3dfe3", "#b2d6cb"];
const NEAR_HILLS = ["#b0d8b4", "#a3d09c"];
const MEADOW = ["#a0d486", "#7fc069"];

const scene = document.getElementById("scene");
const front = document.getElementById("near");
const ctx = scene.getContext("2d");
const frontCtx = front.getContext("2d");
const score = document.getElementById("score");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const sheep = new Sheep();
const horse = new Horse();
const run = new Run();
const flight = new Flight();
const tilt = new Tilt();
const theme = new Theme();
const daylight = document.createElement("canvas"); // the sky and hills by day
const meadow = document.createElement("canvas"); // the grass in front of them

let pixel = 4; // real pixels per drawn one
let width = 0;
let height = 0;
let drops = [];
let grass = [];
let blooms = []; // the flowers, only out by day
let stars = [];
let clear = 0; // 1 when the rain has stopped and the stars are out
let splashes = [];
let colors = NIGHT; // or DAY, or a mix while one fades into the other
let colorsFor = 0; // the light those were mixed for

const pointer = { x: 0, lastTouch: -Infinity, mouse: false };
let reach = 0; // how far the closest drops shift, each way
let camera = 0;
let cameraSpeed = 0;
let touchStart = 0;
let speed = 1;
let slow = false;
let time = 0;
let last = 0;

const mod = (value, size) => ((value % size) + size) % size;
const ground = (near) => height - 28 + 42 * near;
// Which of a list of colors, far to near, belongs to a depth.
const shade = ({ length }, near) =>
  Math.min(length - 1, Math.floor(((near - FARTHEST) / (1 - FARTHEST)) * length));

// Slides with the camera, and wraps so the rain never runs out at the sides.
const PAD = 12;
const scrolled = () => run.travel + flight.travel;
const scrollSpeed = () => run.speed + flight.speed;
const screenX = (x, near) => mod(x - (camera - scrolled() * WIND) * near, width + PAD * 2) - PAD;
// The ground slides only when an animal travels, closer parts faster.
const groundX = (x, near) => mod(x + (scrolled() * near) / ANIMALS, width + PAD * 2) - PAD;

function resize() {
  pixel = innerWidth < 800 ? 3 : 4;
  const w = Math.ceil(innerWidth / pixel);
  const h = Math.ceil(innerHeight / pixel);
  if (w === width && h === height) return;

  const widthChanged = w !== width;
  width = w;
  reach = Math.min(60, 20 + width * 0.12);
  height = h;
  for (const canvas of [scene, front]) {
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w * pixel}px`;
    canvas.style.height = `${h * pixel}px`;
  }
  paintDaylight();
  // Phones change height whenever the address bar moves; keep the rain then.
  if (widthChanged || !drops.length) plant();
}

// Low, uneven hills: how far the land rises at x, from 0 to about 1.
const rise = (x, wide) =>
  0.5 + 0.28 * Math.sin(x / wide) + 0.15 * Math.sin(x / (wide * 0.43) + 1.7) + 0.07 * Math.sin(x / (wide * 0.17) + 4);

function fade(target, [from, to], top, bottom) {
  const gradient = target.createLinearGradient(0, top, 0, bottom);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  target.fillStyle = gradient;
}

function paintDaylight() {
  for (const canvas of [daylight, meadow]) {
    canvas.width = width;
    canvas.height = height;
  }
  const horizon = Math.round(ground(FARTHEST));
  const back = daylight.getContext("2d");
  fade(back, DAY_SKY, 0, horizon);
  back.fillRect(0, 0, width, height);

  const hills = (target, base, tall, wide) => {
    for (let x = 0; x < width; x++) {
      const top = Math.round(base - tall * rise(x, wide));
      target.fillRect(x, top, 1, height - top);
    }
  };
  fade(back, FAR_HILLS, horizon - 18, horizon);
  hills(back, horizon - 4, 13, 47);
  fade(back, NEAR_HILLS, horizon - 12, horizon);
  hills(back, horizon - 3, 8, 29);

  // In front of the mountain, so that its foot sinks into the grass.
  const grassy = meadow.getContext("2d");
  fade(grassy, MEADOW, horizon - 6, height);
  hills(grassy, horizon - 2, 5, 37);
}

function mixColors() {
  if (theme.light === colorsFor) return;
  colorsFor = theme.light;
  colors = Object.fromEntries(
    Object.entries(NIGHT).map(([name, list]) => [name, list.map((color, i) => mix(color, DAY[name][i], theme.light))]),
  );
}

function plant() {
  drops = Array.from({ length: Math.round((width * height) / 500) }, () => {
    const near = FARTHEST + (1 - FARTHEST) * Math.random() ** 2.1;
    const nightOnly = Math.random() > DAY_RAIN;
    const waiting = nightOnly && theme.day;
    return {
      near,
      nightOnly,
      waiting,
      x: Math.random() * (width + PAD * 2),
      y: waiting ? 0 : Math.random() * height,
      fall: 45 + 270 * near,
      length: 2 + 13 * near,
      thick: near > 0.7 ? 2 : 1,
      color: shade(NIGHT.rain, near),
    };
  }).sort((a, b) => a.near - b.near);

  stars = starsIn();
  grass = Array.from({ length: Math.round(width / 5) }, () => {
    const near = FARTHEST + 0.6 * Math.random();
    return {
      near,
      x: Math.random() * (width + PAD * 2),
      tall: 1 + Math.round(near * 3 * Math.random()),
      color: shade(NIGHT.grass, near * 1.3),
    };
  }).sort((a, b) => a.near - b.near);

  // A few small groups of one kind each, spread along the whole width. The
  // kinds take turns, so that even a narrow screen gets all of them.
  const span = width + PAD * 2;
  const groups = Math.max(6, Math.round(span / 50));
  const first = Math.floor(Math.random() * flowers.length);
  blooms = Array.from({ length: groups }, (_, i) => {
    const middle = ((i + Math.random()) / groups) * span;
    const depth = 0.18 + 0.36 * Math.random();
    const kind = flowers[(first + i) % flowers.length];
    return Array.from({ length: 1 + Math.floor(Math.random() * 3) }, (_, j) => {
      const near = depth + 0.08 * Math.random();
      return { near, x: middle + j * (4 + 3 * Math.random()), image: near > 0.32 ? kind.near : kind.far };
    });
  })
    .flat()
    .sort((a, b) => a.near - b.near);
}

const starsIn = () =>
  Array.from({ length: Math.round((width * height) / 1100) }, () => ({
    x: Math.random() * width,
    y: Math.random() * (height - 40),
    blink: Math.random() * 9,
    bright: Math.random() < 0.25,
  }));

function drawByDay(image) {
  if (!theme.light) return;
  ctx.globalAlpha = theme.light;
  ctx.drawImage(image, 0, 0);
  ctx.globalAlpha = 1;
}

function drawStars() {
  const shown = clear * (1 - theme.light);
  if (shown < 0.02) return;
  for (const { x, y, blink, bright } of stars) {
    const twinkle = Math.sin(time * 1.5 + blink) > 0.8 ? 0.4 : 1;
    ctx.globalAlpha = shown * twinkle * (bright ? 0.8 : 0.4);
    ctx.fillStyle = "#b9c6e6";
    ctx.fillRect(Math.round(mod(x + scrolled() * 0.06, width)), Math.round(y), 1, 1);
  }
  ctx.globalAlpha = 1;
}

// So far away that it never moves, neither with the camera nor in a game.
function mountainSpot() {
  const { width: wide, height: tall } = rainier.night;
  return { left: Math.round(width * 0.76 - wide / 2), top: Math.round(ground(FARTHEST)) - tall };
}

function drawMountain() {
  const { left, top } = mountainSpot();
  ctx.drawImage(rainier.night, left, top);
  if (!theme.light) return;
  ctx.globalAlpha = theme.light;
  ctx.drawImage(rainier.day, left, top);
  ctx.globalAlpha = 1;
}

function moveCamera(dt) {
  let target = pointer.x;
  // Without a mouse the camera follows the phone's lean between touches, and
  // drifts a little by itself, or more if there is no lean to follow.
  if (!pointer.mouse && time - pointer.lastTouch > 1.5) {
    const drift = Math.sin(time * 0.35) * 0.45;
    target = tilt.active ? tilt.x + drift * 0.3 : drift;
  }
  if (calm.matches) target = 0;

  const before = camera;
  camera += (target * reach - camera) * (1 - Math.exp(-dt * 4));
  cameraSpeed = dt ? (camera - before) / dt : 0;
}

function moveRain(dt) {
  const target = slow || calm.matches ? SLOW : 1;
  speed += (target - speed) * (1 - Math.exp(-dt * (target < speed ? 7 : 3)));

  // The rain stops for a flight: then only the clouds' own rain is falling,
  // and it is clear what to steer around. Landed drops wait for the end.
  clear += ((flight.playing ? 1 : 0) - clear) * (1 - Math.exp(-dt * 1.5));

  // By day some drops wait for the night in the same way.
  const held = (drop) => flight.playing || (theme.day && drop.nightOnly);
  for (const drop of drops) {
    if (drop.waiting) {
      if (held(drop)) continue;
      drop.waiting = false;
      drop.y = -Math.random() * height;
    }
    drop.y += drop.fall * speed * dt;
    const floor = ground(drop.near);
    if (drop.y < floor) continue;
    if (floor < height) {
      splashes.push({ x: screenX(drop.x, drop.near), y: floor, near: drop.near, color: drop.color, age: 0 });
    };
    drop.x = Math.random() * (width + PAD * 2);
    drop.y = -Math.random() * height * 0.25;
    // A drop still above the screen when its wait starts never shows itself.
    drop.waiting = held(drop);
  }

  for (const splash of splashes) {
    splash.age += speed * dt;
    splash.x += ((scrollSpeed() * splash.near) / ANIMALS) * dt;
  }
  splashes = splashes.filter((splash) => splash.age < 0.24);
}

function drawDrop(target, drop) {
  // Slow motion also shortens the streaks into beads.
  const length = Math.max(2, Math.round(drop.length * (0.35 + 0.65 * speed)));
  // While the camera or the horse moves, streaks lean the way they would on film.
  const lean = Math.max(-0.45, Math.min(0.45, ((cameraSpeed - scrollSpeed() * WIND) * drop.near) / drop.fall));
  const x = screenX(drop.x, drop.near);
  const y = Math.round(drop.y);

  target.fillStyle = colors.rain[drop.color];
  if (Math.abs(lean * length) < 0.5) {
    target.fillRect(Math.round(x), y - length, drop.thick, length);
    return;
  }
  for (let i = 0; i < length; i++) {
    target.fillRect(Math.round(x + lean * i), y - i - 1, drop.thick, 1);
  }
}

function drawSplash({ x, y, color, age }) {
  const step = Math.floor(age / 0.08);
  const left = Math.round(x);
  const top = Math.round(y);
  ctx.fillStyle = colors.rain[color];
  if (step === 0) {
    ctx.fillRect(left - 1, top - 1, 3, 1);
  } else {
    ctx.fillRect(left - step - 1, top - step, 1, 1);
    ctx.fillRect(left + step + 1, top - step, 1, 1);
  }
}

function drawGrass({ x, near, tall, color }) {
  const left = Math.round(groundX(x, near));
  const base = Math.round(ground(near));
  ctx.fillStyle = colors.grass[color];
  ctx.fillRect(left, base - tall, 1, tall);
  ctx.fillRect(left + 2, base - tall - 1, 1, tall + 1);
  ctx.fillRect(left + 4, base - tall + 1, 1, Math.max(1, tall - 1));
}

function drawFlowers() {
  if (!theme.light) return;
  ctx.globalAlpha = theme.light;
  for (const { x, near, image } of blooms) {
    ctx.drawImage(image, Math.round(groundX(x, near)), Math.round(ground(near)) - image.height);
  }
  ctx.globalAlpha = 1;
}

const resting = () => run.idle && flight.idle;
const playing = () => run.playing || flight.playing;

function animalSpots() {
  const margin = width < 200 ? 6 : 14;
  const horseX = width - margin - horse.width;
  return { horseX, sheepX: horseX - sheep.width - 5, floor: Math.round(ground(ANIMALS)) };
}

// A cloud with its downpour, and above it something hanging from the sky.
function drawSky(floor) {
  for (const { x, low, high, hanging, raining } of flight.obstacles) {
    const left = Math.round(x);
    const cloudTop = floor - Math.round(low);
    if (raining) {
      const from = cloudTop + cloud.height - 2;
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = colors.downpour[i % 2];
        // Uneven spacing and speeds, so the columns never line up.
        const spacing = 11 + ((i * 5) % 4);
        const shift = Math.floor(time * (130 + ((i * 37) % 50)) + i * i * 7) % spacing;
        for (let y = from - spacing + shift; y < floor; y += spacing) {
          const top = Math.max(from, y);
          const bottom = Math.min(floor, y + 7);
          if (bottom > top) ctx.fillRect(left + 4 + i * 2, top, 1, bottom - top);
        }
      }
      for (let i = 0; i < 6; i++) {
        const hop = Math.floor(time * 12 + i * 3) % 4;
        ctx.fillRect(left + 2 + i * 6 + hop, floor - (hop % 2), 1, 1);
      }
    }
    ctx.drawImage(cloud, left, cloudTop);

    const image = hangings[hanging];
    const middle = left + cloud.width / 2;
    const top = floor - Math.round(high) - image.height;
    ctx.fillStyle = "#5a5e75";
    for (const { aside, higher } of SIDES) {
      const sideTop = floor - Math.round(high) - higher - smallStar.height;
      ctx.fillRect(middle + aside, 0, 1, Math.max(0, sideTop + 1));
      ctx.drawImage(smallStar, middle + aside - 3, sideTop);
    }
    ctx.fillStyle = "#8b8fa6";
    ctx.fillRect(middle, 0, 1, Math.max(0, top + 1));
    for (let y = top - 12; y > -3; y -= 14) ctx.drawImage(bead, middle - 1, y);
    ctx.drawImage(image, middle - Math.floor(image.width / 2), top);
  }
}

function drawRainbow(sheepX, floor) {
  const start = Math.round(sheepX + 21);
  flight.trail.forEach(({ at, lift, wave }, i) => {
    // Fill in every column up to the next point, so steep dives stay joined.
    const next = flight.trail[i + 1] ?? (flight.playing ? { at: flight.flown, lift: flight.lift } : { at, lift });
    const wide = Math.max(1, Math.ceil(next.at - at));
    for (let step = 0; step <= wide; step++) {
      const height = lift + ((next.lift - lift) * step) / wide;
      const top = floor - Math.round(height) - 16 + (wave ? 1 : 0);
      const x = Math.round(start + flight.flown - at - step);
      if (x < start) continue;
      RAINBOW.forEach((color, band) => {
        ctx.fillStyle = color;
        ctx.fillRect(x, top + band * 2, 1, 2);
      });
    }
  });
}

function drawAnimals() {
  const { horseX, sheepX: sheepHome, floor } = animalSpots();
  const sheepX = Math.round(sheepHome + run.sheepOffset);

  for (const { kind, x, up, age, fallen } of run.obstacles) {
    const image = kind === "bird" ? birds[Math.floor(age * 7) % 2] : fallen ? fallenFence : fences[kind];
    ctx.drawImage(image, Math.round(x), floor - 1 - Math.round(up) - image.height);
  }
  drawSky(floor);
  drawRainbow(sheepX, floor);
  const horseLeft = Math.round(horseX + flight.horseOffset);
  const horsePose = flight.horseReturning ? { gait: "walk", stride: flight.horseStride } : run;
  horse.draw(ctx, horseLeft, floor - 2 - Math.round(run.lift), time, horsePose);
  sheep.draw(ctx, sheepX, floor - Math.round(flight.lift), time, {
    aloft: !flight.idle,
    wings: flight.wings,
    hurt: flight.hurt,
  });
  ctx.fillStyle = "#fff4dc";
  for (const { x, up } of flight.feathers) ctx.fillRect(Math.round(x), floor - Math.round(up), 2, 1);

  // The patch the sheep eats from. A flight leaves it behind, and it grows
  // back where the sheep lands.
  const patchX = sheepX + (flight.playing ? Math.round(flight.sinceTakeOff) : 0);
  ctx.fillStyle = "#3f7a4f";
  [[-3, 2], [-1, 3], [1, 2], [3, 3], [5, 2], [8, 1]].forEach(([dx, full]) => {
    const tall = Math.round(full * flight.grown);
    ctx.fillRect(patchX + dx, floor + 1 - tall, 1, tall);
  });
}

let scoreShown = "";

function showScore() {
  const game = [run, flight].find(({ idle }) => !idle);
  score.classList.toggle("shown", Boolean(game));
  if (!game) return; // keep the last score while it fades
  const best = game.best ? `<span>HI ${game.best}</span>` : "";
  const text = best + game.score;
  if (text === scoreShown) return;
  scoreShown = text;
  score.innerHTML = text;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  moveCamera(dt);
  const wereApart = !resting();
  const spots = animalSpots();
  run.update(dt, spots);
  flight.update(dt, { ...spots, width, sky: spots.floor });
  // Together again after either game: the sheep checks who is behind it.
  if (wereApart && resting()) sheep.lookBack(time);
  document.documentElement.classList.toggle("playing", playing());
  document.documentElement.classList.toggle("flying", flight.playing);
  showScore();
  moveRain(dt);
  theme.update(dt);
  mixColors();

  ctx.clearRect(0, 0, width, height);
  frontCtx.clearRect(0, 0, width, height);

  drawByDay(daylight);
  drawStars();
  drawMountain();
  drawByDay(meadow);
  grass.forEach(drawGrass);
  drawFlowers();
  splashes.forEach(drawSplash);
  let animalsDrawn = false;
  for (const drop of drops) {
    if (!animalsDrawn && drop.near > ANIMALS) {
      drawAnimals();
      animalsDrawn = true;
    }
    drawDrop(drop.near > IN_FRONT_OF_WORDS ? frontCtx : ctx, drop);
  }
  if (!animalsDrawn) drawAnimals();

  requestAnimationFrame(frame);
}

const overWords = (target) => target instanceof Element && Boolean(target.closest("[data-slow]"));

// The animals are only paint on the canvas, so check the pointer by position.
// A little slack around them makes them easy to tap. They only listen at rest.
function animalUnder({ clientX, clientY, target }) {
  if (!resting() || overWords(target)) return null;
  const { horseX, sheepX, floor } = animalSpots();
  const x = clientX / pixel;
  const y = clientY / pixel;
  const over = (left, animal) =>
    x > left - 2 && x < left + animal.width + 2 && y > floor - animal.height - 4 && y < floor + 3;
  if (over(sheepX, sheep)) return sheep;
  if (over(horseX, horse)) return horse;
  return null;
}

// The mountain switches between day and night, also only at rest.
function overMountain({ clientX, clientY, target }) {
  if (!resting() || overWords(target)) return false;
  const { left, top } = mountainSpot();
  return onRainier(clientX / pixel - left, clientY / pixel - top);
}

// Whichever game is on takes the jump button; the other ignores it.
function hop() {
  run.jump();
  flight.flap();
}

function follow(event) {
  pointer.mouse = event.pointerType === "mouse";
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  if (!pointer.mouse) pointer.lastTouch = time;
}

addEventListener("pointermove", (event) => {
  follow(event);
  document.documentElement.style.cursor = animalUnder(event) || overMountain(event) ? "pointer" : "";
  // Dragging a finger down ducks until it lifts.
  if (run.playing && event.pointerType !== "mouse" && event.clientY - touchStart > 24) run.duck(true);
});
addEventListener("click", (event) => {
  const animal = animalUnder(event);
  if (!animal && overMountain(event)) {
    theme.toggle();
    return;
  }
  if (!animal) {
    // A tap on nothing in particular is a calm moment for the iPhone dialog.
    if (!pointer.mouse && resting() && !event.target.closest("a")) tilt.ask();
    return;
  }
  slow = false;
  if (animal === horse) run.start(width);
  else flight.start(width, animalSpots().floor);
});
addEventListener("pointerdown", (event) => {
  follow(event);
  touchStart = event.clientY;
  if (playing()) {
    if (event.button === 0) hop();
    return;
  }
  slow = overWords(event.target);
});
addEventListener("pointerover", (event) => {
  slow = !playing() && overWords(event.target);
});
// A finger that lifts, or turns into a scroll, lets the rain go again.
for (const type of ["pointerup", "pointercancel"]) {
  addEventListener(type, (event) => {
    if (event.pointerType === "mouse") return;
    slow = false;
    run.duck(false);
  });
}
const JUMP_KEYS = ["Space", "ArrowUp", "KeyW"];
const DUCK_KEYS = ["ArrowDown", "KeyS"];
addEventListener("keydown", (event) => {
  if (!playing() || event.metaKey || event.ctrlKey || event.altKey) return;
  if (JUMP_KEYS.includes(event.code)) {
    if (!event.repeat) hop();
  } else if (DUCK_KEYS.includes(event.code)) {
    run.duck(true);
  } else {
    return;
  }
  event.preventDefault();
});
addEventListener("keyup", (event) => {
  if (DUCK_KEYS.includes(event.code)) run.duck(false);
});
addEventListener("blur", () => run.duck(false));
document.documentElement.addEventListener("pointerleave", () => {
  slow = false;
});
addEventListener("focusin", (event) => {
  if (event.target.matches(":focus-visible")) slow = overWords(event.target);
});
addEventListener("focusout", () => {
  slow = false;
});
addEventListener("resize", resize);

resize();
requestAnimationFrame((now) => {
  last = now;
  frame(now);
});
