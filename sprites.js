// Pixel art as text: one character per pixel, "." is transparent.
const COLORS = {
  // sheep
  w: "#ffffff",
  s: "#cdd6e4",
  f: "#f3d9c6",
  p: "#f0a9a4",
  g: "#5b5260",
  G: "#3d3743",
  // horse
  b: "#a8683c",
  B: "#74442a",
  d: "#4f2d1e",
  m: "#5b3524",
  c: "#e6c9a8",
  h: "#c48b5f",
  // fences and birds
  r: "#e0524a",
  y: "#f2c14e",
  Y: "#c98f2b",
  o: "#ee7f3a",
  // wings, clouds
  a: "#fff4dc",
  A: "#e6b980",
  n: "#8d99b3",
  N: "#5d6883",
  // the mountain, from bright snow down to rock, haze and firs
  1: "#6f7f9d",
  2: "#50607d",
  3: "#35425b",
  4: "#212a3d",
  5: "#131a27",
  6: "#0b1415",
  // shared
  k: "#17131a",
};

// The mountain in daylight.
const DAY_COLORS = {
  1: "#ffffff",
  2: "#dbe7f3",
  3: "#b3c6da",
  4: "#8199b4",
  5: "#64879a",
  6: "#3f7059",
};

function sprite(rows, colors = COLORS) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(...rows.map((row) => row.length));
  canvas.height = rows.length;
  const ctx = canvas.getContext("2d");
  rows.forEach((row, y) => {
    [...row].forEach((key, x) => {
      if (key === ".") return;
      ctx.fillStyle = colors[key];
      ctx.fillRect(x, y, 1, 1);
    });
  });
  return canvas;
}

function mirrored(image) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d");
  ctx.scale(-1, 1);
  ctx.drawImage(image, -image.width, 0);
  return canvas;
}

const sheepBody = sprite([
  ".....www..www.......",
  "...wwwwwwwwwwwww....",
  "..wwwwwwwwwwwwwwww..",
  ".wwwwwwswwwwwswwwww.",
  ".wwwwssswwwssswwwwww",
  "wwwwwwwwwwwwwwwwwwww",
  "wwwwwwwwwwwwwwwwwwww",
  ".wwwswwwwwswwwwswwws",
  ".wwsswwwsswwwsswwws.",
  "..wwwwwwwwwwwwwwss..",
  "...sswwssswwssssss..",
  "....ggGG....ggGG....",
  "....ggGG....ggGG....",
  "....ggGG....ggGG....",
  "....kkkk....kkkk....",
]);

const sheepHead = sprite([
  "...www....",
  "..wwwwww..",
  ".wwwwwwwff",
  ".wwffwwfpf",
  ".ffffffff.",
  "ffkfffff..",
  "ffkfffff..",
  "gfffpfff..",
  ".ffffff...",
]);

// Halfway through turning its head, facing us.
const sheepHeadFront = sprite([
  "...wwww...",
  "..wwwwww..",
  "ffwwwwwwff",
  "fpwffffwpf",
  "..ffffff..",
  "..kffffk..",
  "..kffffk..",
  "..pfggfp..",
  "...ffff...",
]);

const sheepHeadBack = mirrored(sheepHead);

const sheepBlink = sprite(["f", "g"]);

const horseHead = sprite([
  "......b..b....................",
  ".....bb.bbm...................",
  "....bbbbbmmm..................",
  "...bbbbbbbmmm.................",
  "..bbbbbbbbbmm.................",
  ".bbbbkbbbbbmmm................",
  "bbbbbkbbbbbbmm................",
  "ccbbbbbbbbbbmmm...............",
  "ckcbbbbbbbbbbmm...............",
  "cccbb.bbbbbbbmmm..............",
  ".cc...bbbbbbbbmm..............",
]);

// Stretched low and forward, to slip under a bird.
const horseLowHead = sprite([
  "......b..b.........",
  ".....bbbbmmmmmm....",
  "...bbbbbbbbbbmmmmm.",
  "..bbbkbbbbbbbbbbbb.",
  "bbbbbkbbbbbbbbbbbb.",
  "ccbbbbbbbbbbbbbbbb.",
  "ckcbbbbbbbbbbbbbbb.",
  "cccbbbbbbbbbbbbb...",
  ".cc....bbbbbbb.....",
]);

const horseTorso = sprite([
  "......bbbbbbbbbbbbbbbbbbbb....",
  "......bbbbbbbbbbbbbbbbbbbbbb..",
  "......bbbbbbbbbbbbbbbbbbbbbbb.",
  ".......bbbbbbbbbbbbbbbbbbbbbb.",
  ".......bbbbbbbbbbbbbbbbbbbbbb.",
  ".......bbbbbbbbbbbbbbbbbbbbbb.",
  "........bbbbbbbbbbbbbbbbbbbbb.",
  "........BbbbbbbbbbbbbbbbbbbbB.",
  ".........BBBBBBBBBBBBBBBBBBB..",
]);

const horseStandingLegs = sprite([
  ".........bbbBBB......bbbBBB...",
  ".........bbbBBB......bbbBBB...",
  ".........bbbBBB......bbbBBB...",
  ".........bbbBBB......bbbBBB...",
  ".........hhhddd......hhhddd...",
  ".........kkkkkk......kkkkkk...",
]);

// The gallop is a set of poses, each held for its own time. Turning the legs
// evenly instead makes them look like wheels: what reads as running is the
// rhythm of gathering, pushing off, stretching out and landing.
//
// Each hoof is [ahead of its joint, up from the ground]. The hind hooves land
// one after the other, then the fore hooves, then all four are in the air.
// `front` and `back` lift the two ends of the body, which rocks as it runs.
const GALLOP = [
  // gathered in the air
  { hold: 1.4, front: 1, back: 1, nearHind: [4, 2], farHind: [1, 4], nearFore: [-2, 4], farFore: [-5, 3] },
  // hind hooves land and push
  { hold: 0.8, front: 2, back: 0, nearHind: [4, 0], farHind: [6, 1], nearFore: [2, 5], farFore: [0, 5] },
  { hold: 0.8, front: 2, back: 0, nearHind: [-2, 0], farHind: [2, 0], nearFore: [6, 4], farFore: [4, 5] },
  // stretched out
  { hold: 1.5, front: 1, back: 1, nearHind: [-8, 1], farHind: [-5, 0], nearFore: [8, 2], farFore: [9, 4] },
  // fore hooves land and carry
  { hold: 0.8, front: 0, back: 1, nearHind: [-8, 4], farHind: [-8, 2], nearFore: [4, 0], farFore: [8, 1] },
  { hold: 0.8, front: 0, back: 2, nearHind: [-4, 5], farHind: [-6, 5], nearFore: [-2, 0], farFore: [3, 0] },
  { hold: 0.9, front: 0, back: 1, nearHind: [1, 4], farHind: [-2, 5], nearFore: [-6, 2], farFore: [-4, 0] },
];
const GALLOP_LENGTH = GALLOP.reduce((sum, pose) => sum + pose.hold, 0);

function gallopPose(stride) {
  let left = (stride % 1) * GALLOP_LENGTH;
  return GALLOP.find((pose) => (left -= pose.hold) < 0) ?? GALLOP[0];
}

// The walk is even, so it is drawn from timing alone. Each leg repeats one
// cycle: the hoof lands ahead, slides back under the body while it carries
// weight, then lifts, folds and swings forward again. `lands` is when in the
// cycle each hoof touches down.
const WALK = {
  grounded: 0.62,
  reach: 3.5,
  fold: 2,
  // Four even beats: hind then fore on one side, then the other side.
  lands: { nearHind: 0, nearFore: 0.25, farHind: 0.5, farFore: 0.75 },
};
const WALK_FRAMES = 12; // drawings per cycle

// Where each leg joins the body, from the sprite's left edge.
const LEGS = {
  farHind: { x: 24, near: false, hind: true },
  farFore: { x: 12, near: false, hind: false },
  nearHind: { x: 22, near: true, hind: true },
  nearFore: { x: 9, near: true, hind: false },
};
const LEG_LENGTH = 9;

// Hoof position: `ahead` of the joint and `up` from the ground.
function hoofInWalk(leg, stride) {
  const { grounded, reach, fold, lands } = WALK;
  const phase = (((stride - lands[leg]) % 1) + 1) % 1;
  if (phase < grounded) return { ahead: reach * (1 - (2 * phase) / grounded), up: 0 };
  const swing = (phase - grounded) / (1 - grounded);
  return { ahead: -reach * Math.cos(Math.PI * swing), up: fold * Math.sin(Math.PI * swing) };
}

// Over a jump: forelegs tucked on the way up, reaching for the ground on the
// way down, with the hind legs doing the opposite.
function hoofInJump(leg, rising) {
  const { near, hind } = LEGS[leg];
  const apart = near ? 0 : 1.5;
  if (hind) return rising ? { ahead: -7 + apart, up: 1 } : { ahead: -2 + apart, up: 4 };
  return rising ? { ahead: 1 + apart, up: 5 } : { ahead: 6 - apart, up: 1 };
}

// `raised` is how far this end of the body has lifted the joint.
function drawLeg(ctx, leg, x, ground, raised, { ahead, up }) {
  const { x: joint, near, hind } = LEGS[leg];
  const top = { x: x + joint, y: ground - LEG_LENGTH - raised };
  const hoof = { x: top.x - ahead, y: ground - 1 - up };
  // Folding pushes the knee forward and the hock back.
  const bend = (0.5 + up * 0.7) * (hind ? 1 : -1);
  const knee = { x: (top.x + hoof.x) / 2 + bend, y: (top.y + hoof.y) / 2 };

  const line = (from, to, thick) => {
    const steps = Math.ceil(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)));
    for (let i = 0; i <= steps; i++) {
      const part = steps ? i / steps : 0;
      ctx.fillRect(
        Math.round(from.x + (to.x - from.x) * part),
        Math.round(from.y + (to.y - from.y) * part) - 1,
        thick,
        2,
      );
    }
  };
  ctx.fillStyle = COLORS[near ? "b" : "B"];
  line(top, knee, 3);
  line(knee, hoof, 3);
  ctx.fillStyle = COLORS[near ? "h" : "d"];
  ctx.fillRect(Math.round(hoof.x), Math.round(hoof.y) - 1, 3, 2);
}

const horseBlink = sprite(["b", "d"]);

const horseTails = [
  ["mm...", ".mmm.", ".mmmm", "..mmm", "..mmm", "..mmm", "..mmm", "...mm", "...m."],
  ["mm....", ".mmm..", ".mmmm.", "..mmmm", "...mmm", "....mm", "....mm", ".....m"],
  ["mm.....", ".mmmm..", "..mmmmm", "....mmm", ".....mm", "......m"],
].map((rows) => sprite(rows));

const between = (min, max) => min + Math.random() * (max - min);

// True for a moment every few seconds.
function blinker(min, max, length) {
  let next = between(min, max);
  return (time) => {
    if (time > next + length) next = time + between(min, max);
    return time >= next;
  };
}

export class Sheep {
  width = 25;
  height = 19;
  // How far the head travels from standing to grazing, in pixels.
  static REACH = 9;

  #blinks = blinker(2, 6, 0.14);
  #start = between(3, 5); // of the next meal
  #length = 4.5;
  #glance = -Infinity;

  // A glance over its shoulder at whoever is standing behind it.
  lookBack(time) {
    const eating = this.#lowered(time) > 0;
    // Finish the mouthful first, or put off a meal that is about to start.
    if (eating) this.#length = time - this.#start + 0.6;
    else this.#start = Math.max(this.#start, time + between(5, 9));
    this.#glance = time + (eating ? 0.7 : 0.3);
  }

  // 0 is facing ahead, 1 is halfway round, 2 is looking back.
  #turned(time) {
    const into = time - this.#glance;
    if (into < 0 || into > 2.2) return 0;
    return into < 0.12 || into > 2.08 ? 1 : 2;
  }

  #lowered(time) {
    if (time >= this.#start + this.#length) {
      this.#start = time + between(6, 12);
      this.#length = between(4, 6.5);
    }
    const into = time - this.#start;
    const left = this.#start + this.#length - time;
    return Math.max(0, Math.min(1, into / 0.6, left / 0.6));
  }

  // x is the left edge, y is the ground. wings is a key of `wings` or null.
  draw(ctx, x, y, time, { aloft = false, wings: wing = null, hurt = false } = {}) {
    if (aloft) this.#start = Math.max(this.#start, time + 3); // no meals up there
    const lowered = aloft ? 0 : this.#lowered(time);
    // Small nibbles while the head is down.
    const nibble = lowered === 1 && Math.floor(time * 5) % 4 === 0 ? 1 : 0;
    const drop = Math.round(lowered * Sheep.REACH) - nibble;
    const turned = lowered || aloft ? 0 : this.#turned(time);
    // The head swings around the neck, so it moves back as it turns.
    const headX = x + turned * 2;
    const headY = y - 19 + drop;

    const drawWing = (dx, dy) => {
      const { image, left, top } = wings[wing];
      ctx.drawImage(image, x + left + dx, y + top + dy);
    };
    if (wing && wing !== "bud") drawWing(-4, -1);
    ctx.drawImage(sheepBody, x + 5, y - sheepBody.height);
    ctx.drawImage([sheepHead, sheepHeadFront, sheepHeadBack][turned], headX, headY);
    if (turned === 2) {
      // One slow blink at the horse.
      const into = time - this.#glance;
      if (into > 1 && into < 1.18) ctx.drawImage(sheepBlink, headX + 7, headY + 5);
    } else if (!turned && (hurt || this.#blinks(time))) {
      ctx.drawImage(sheepBlink, headX + 2, headY + 5);
    }
    if (wing) drawWing(0, 0);
  }
}

export class Horse {
  width = 33;
  height = 26;

  #blinks = blinker(2, 7, 0.16);
  #swishes = blinker(2, 5, 1.2);

  // y is the ground. gait is "stand", "walk", "run", "jump" or "dazed", and
  // stride counts leg cycles.
  draw(ctx, x, y, time, { gait = "stand", stride = 0, low = false, rising = false } = {}) {
    let pose = { front: 0, back: 0 };
    if (gait === "run") pose = gallopPose(stride);
    if (gait === "jump") pose = rising ? { front: 2, back: 0 } : { front: 0, back: 2 };
    const { front, back } = pose;

    const walked = Math.floor(stride * WALK_FRAMES) / WALK_FRAMES;
    const nod = gait === "walk" && Math.cos(walked * Math.PI * 4) < 0 ? 1 : 0;
    const top = y - this.height;
    const headX = low ? x - 6 : x;
    const headY = top - front + (low ? 9 : nod);

    // At speed the tail streams out behind.
    let tail = this.#swishes(time) ? [1, 2, 1, 0][Math.floor(time * 7) % 4] : 0;
    if (gait === "run" || gait === "jump") tail = Math.floor(time * 10) % 2 ? 2 : 1;

    const standing = gait === "stand" || gait === "dazed";
    const legs = (near) => {
      for (const leg of Object.keys(LEGS)) {
        if (LEGS[leg].near !== near) continue;
        let hoof;
        if (gait === "run") hoof = { ahead: pose[leg][0], up: pose[leg][1] };
        else if (gait === "walk") hoof = hoofInWalk(leg, walked);
        else hoof = hoofInJump(leg, rising);
        drawLeg(ctx, leg, x, y, LEGS[leg].hind ? back : front, hoof);
      }
    };

    ctx.drawImage(horseTails[tail], x + 27, top + 12 - back);
    if (standing) ctx.drawImage(horseStandingLegs, x, top + 20);
    else legs(false);
    // The body in three slices, so it can tilt between its two ends. The first
    // is as wide as the neck, which has to stay joined to it.
    const slices = [
      [0, 15, front],
      [15, 7, Math.round((front + back) / 2)],
      [22, 8, back],
    ];
    for (const [left, wide, lift] of slices) {
      const { height } = horseTorso;
      ctx.drawImage(horseTorso, left, 0, wide, height, x + left, top + 11 - lift, wide, height);
    }
    if (!standing) legs(true);
    ctx.drawImage(low ? horseLowHead : horseHead, headX, headY);
    if (gait === "dazed" || this.#blinks(time)) {
      ctx.drawImage(horseBlink, headX + 5, headY + (low ? 3 : 5));
    }
  }
}

const lowFence = [
  "w........w",
  "wrrwwrrwww",
  "w........w",
  "w........w",
  "wwwrrwwrrw",
  "w........w",
  "w........w",
  "ww......ww",
];

export const fences = {
  low: sprite(lowFence),
  // three in a row, sharing posts
  triple: sprite(lowFence.map((row) => row + row.slice(1) + row.slice(1))),
  high: sprite([
    "w........w",
    "wrrwwrrwww",
    "w........w",
    "w........w",
    "wwwrrwwrrw",
    "w........w",
    "w........w",
    "w........w",
    "wrrwwrrwww",
    "w........w",
    "w........w",
    "w........w",
    "ww......ww",
  ]),
  wide: sprite([
    ".......w........w",
    "w......wrrwwrrwww",
    "wrrwwrrwww......w",
    "w......w.w......w",
    "w......wwwrrwwrrw",
    "wwwrrwwrrw......w",
    "w......w.w......w",
    "w......w.w......w",
    "ww....wwww.....ww",
  ]),
};

export const fallenFence = sprite([
  "....rr........",
  "wrrwwrrwwrr...",
  "...wwrrwwrrwwr",
]);

export const birds = [
  sprite([
    "...Yy.....",
    "...YYy....",
    "....YYy...",
    "yy.yyyyyy.",
    ".yyyyyyyko",
    "..yyyyyyy.",
    "....yyy...",
  ]),
  sprite([
    "..........",
    "..........",
    "......yyy.",
    "yy.yyyyyko",
    ".yyYYYyyy.",
    "..YYYyyy..",
    "..YY......",
  ]),
];

// The sheep's wings, from fully raised to fully beaten down, with where each
// sits relative to its left edge and feet.
const wings = {
  bud: {
    left: 12,
    top: -16,
    image: sprite([
      ".AA.",
      "AaaA",
      "AaaA",
      ".AA.",
    ]),
  },
  up: {
    left: 11,
    top: -23,
    image: sprite([
      "...AAA......",
      "..AaaaAA....",
      "..AaaaaaAA..",
      ".AaaaaaaaaA.",
      ".AaaaaaAAA..",
      ".AaaaaaaaaA.",
      ".AaaaaAAAA..",
      "AaaaaaaaA...",
      "AaaaaAAA....",
      ".AaaaA......",
      "..AAA.......",
    ]),
  },
  raised: {
    left: 11,
    top: -20,
    image: sprite([
      ".....AAAA....",
      "...AAaaaaAA..",
      "..AaaaaaaaaA.",
      ".AaaaaaaaAA..",
      ".AaaaaaaaaaA.",
      "AaaaaaaAAAA..",
      "AaaaaaaaaA...",
      ".AaaaAAAA....",
      "..AAA........",
    ]),
  },
  level: {
    left: 11,
    top: -17,
    image: sprite([
      "..AAAAAAA.....",
      ".AaaaaaaaAAA..",
      "AaaaaaaaaaaaA.",
      "AaaaaAaaaAaaaA",
      ".AaaaAaaaAaaA.",
      "..AAA.AAA.AA..",
    ]),
  },
  low: {
    left: 11,
    top: -16,
    image: sprite([
      "..AAAAA.....",
      ".AaaaaaAA...",
      "AaaaaaaaaA..",
      "AaaaaaaaaaA.",
      "AaaAaaaaaaaA",
      ".AaAaaAaaaaA",
      "..A.AaAaaaA.",
      ".....A.AaaA.",
      "........AA..",
    ]),
  },
  down: {
    left: 11,
    top: -15,
    image: sprite([
      ".AAAA.....",
      "AaaaaA....",
      "AaaaaaA...",
      "AaaaaaaA..",
      "AaAaaaaaA.",
      ".AaAaaaaA.",
      "..AAaaAaaA",
      "...AaaAaaA",
      "....AA.AA.",
    ]),
  },
};

export const cloud = sprite([
  "...............nnnnn................",
  ".............nnnnnnnnn..............",
  "....nnnnnnnnnnnnnnnnnnn.............",
  "...nnnnnnnnnnnnnnnnnnnnnnnnnnnnn....",
  "..nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn..",
  ".nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.",
  "nnnnnnnnnnnnkknnnnnnkknnnnnnnnnnnnnn",
  "nnnnnnnnnnnnnkknnnnkknnnnnnnnnnnnnnN",
  "nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnN",
  "NnnnnnnnnnnnnnnnkknnnnnnnnnnnnnnnnNN",
  ".NNNnnnnnnnnnNNNnnnnnNNNnnnnnnnnNNN.",
  "..NNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNN..",
]);

export const hangings = {
  star: sprite([
    ".......y.......",
    "......yyy......",
    "......yyy......",
    ".....yyyyy.....",
    "yyyyyyyyyyyyyyy",
    ".yyyyyyyyyyyyy.",
    "..yyykyyykyyy..",
    "...yykyyykyy...",
    "...yyyyyyyyy...",
    "...ypyyyyypy...",
    "..yyyyyyyyyyy..",
    "..yyyyyYyyyyy..",
    ".yyyyY...Yyyyy.",
    ".yYY.......YYy.",
  ]),
  moon: sprite([
    ".....yyyy....",
    "...yyyyy.....",
    "..yyyyy......",
    ".yyyyy.......",
    ".yyyyy.......",
    "yykyyy.......",
    "yykyyy.......",
    "ypyyyyy......",
    "yyyyyyyy....y",
    ".yyyyyyyyyyyy",
    ".YyyyyyyyyyyY",
    "..YyyyyyyyyY.",
    "....YYYYYY...",
  ]),
};

export const smallStar = sprite([
  "...y...",
  "..yyy..",
  "yyyyyyy",
  ".yyyyy.",
  "..yyy..",
  ".yy.yy.",
  ".y...y.",
]);

export const bead = sprite([".y.", "yyy", ".y."]);

const FLOWER_COLORS = {
  l: "#7a63d2", // lupine
  L: "#a596ec",
  r: "#e2476a", // paintbrush
  R: "#f47f86",
  v: "#c49be8", // aster
  w: "#ffffff", // avalanche lily
  y: "#f7cf4d",
  t: "#4c8f45", // stems and leaves
};

// What blooms along Rainier's trails in summer. `far` is the same flower from
// further away.
export const flowers = [
  { near: [".L.", ".l.", "lLl", "lll", ".t.", "tt."], far: ["L", "l", "t"] },
  { near: [".R.", "rRr", "rrr", ".t.", ".tt"], far: ["R", "r", "t"] },
  { near: [".v.", "vyv", ".v.", ".t."], far: ["v", "t"] },
  { near: ["w.w", ".y.", "w.w", ".t.", "tt."], far: ["w", "t"] },
].map(({ near, far }) => ({ near: sprite(near, FLOWER_COLORS), far: sprite(far, FLOWER_COLORS) }));

// Mount Rainier as Seattle sees it, with Little Tahoma on its left shoulder.
const rainierRows = [
  "....................................................................................................................................................",
  "......................................................................111...........................................................................",
  "..................................................................1111111111........................................................................",
  ".................................................................1111111111111.....11...............................................................",
  "...............................................................1111111112222111111111111............................................................",
  "..............................................................111111111122223211111221111...........................................................",
  "............................................................111211111111222322222223222211..........................................................",
  "............................................................1121111111111222332222232222211.........................................................",
  "...........................................................111211111111111222333222223322211........................................................",
  ".........................................................11111221111111112222333222222333221.1......................................................",
  ".........................................................1111122211112112222233322222233322211......................................................",
  "........................................................11111222111121122222233222222233332212111...................................................",
  "......................................................11112122211112111222222232222222433322221111..................................................",
  "......................................................111211222111112111122222232222224433232222211.................................................",
  ".....................................................14231112211111423111222222222222224433232222211................................................",
  "....................................................141231121111114123111222242322222222444333322221................................................",
  "...................................................11442321111111144213111224423222222244442323322221...............................................",
  "...................................................1444233114131112444431114442332222224444322333222111.............................................",
  "..................................................44413221111413111441311114443332222222442322333242311.............................................",
  "................................................14413222111144131142131111114444332222222244322333422321............................................",
  "................................................1422321111444131114131112111114443322222222423223344232111..........................................",
  "...............................................11413221144413121121111111211112443333222222222223334443311..........................................",
  ".......................................4.......112122111144131221211111112111142323332222242332233322442321.........................................",
  ".......................................4.....1122142311111413122111141311221111112333222224232322332242232111.......................................",
  "......................................24.....12241311111413112221111144132211111223322222442322332332242322111......................................",
  "....................................22444.4411244113111111112221111144113221141322233222222423233223224232222111....................................",
  "....................................24444444112241311111114132221111441312221141322232222224442333223224232232111...................................",
  "....................................4244444422441311111114132222111441311122211413223222224442333322222244232322111.................................",
  "...................................42244444444313111111114132211114443131222111413112222244432322333322244232233211.................................",
  ".................................1422444444443331111111114433111111144431221114413111222244443232233332444423223334131..............................",
  ".................................1224444444443113111111444213111114443131221144413111222224442422333332444223223332441..............................",
  "................................111111144323444431111114423111111144313112111144413112222222444443333222244423222334423.............................",
  "..............................1111111444134444313111144411311111444431311121111441311122222244442333322222444442323444131...........................",
  ".............................41111114444434422311111142244131111144441131121144443131111222444443233322222444432322334443111........................",
  "...........................4442111244443434113211121114443231121114424413121144441411121223442443332333224322442233334444423..2.....................",
  "........................1144111114442424342413111111244424131111144243113111144431311112222442444323322224222432232233444423111.....................",
  "........................44444424444423444443414121244443232121214444423141212144442321213232444442424232324444443242324444424444.1..................",
  ".....................4441244444444321444441412121444443214121214444422321212121444441412132344444324232323234444444423444444442212..................",
  ".....................4442122444444444344414221222444444423222122444442242122212442442322212444444443423332344444444342344434444444442...............",
  "..................12124444124444443434441232121214444444123212124444434232121244244414121213444444342323234444444423332444444444443244.2............",
  "...............4.45454425444545454545454544442424454545252424244545444444242445354525242424354534454535343545456545444435454545453545442............",
  "...............5242445244545454544454545444424254545442524242445654445252424244535452524243435453445453534364546454534443465454545454545244.........",
  "............54544654425454546452545454545244445454535644424263546444544442464244535452524242445444545456536664666464536454644454545354544254.2......",
  ".........4244545264545464546654545454545252424454645364466266626664535462426244535454464242465456665464666666666666646664666454546454645343445......",
  "......644455655566645656656665545565556544444665666566646666666666666566646665465655546444646656666666666666666666666666666665656665665554445.5.6...",
  ".....5.444.466646666666666666654656656664646466666666666666666666666666666666666566556664666666666666666666666666666666666666666666666655646.5...4..",
  "..645.665666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666.5.6.44",
  ".......6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6....",
  "6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.6.",
  "....................................................................................................................................................",
];

export const rainier = { night: sprite(rainierRows), day: sprite(rainierRows, DAY_COLORS) };

// Whether a point, from the sprite's top left corner, is on the mountain and
// not in the sky beside it.
export function onRainier(x, y) {
  const peak = rainierRows.findIndex((row) => (row[Math.floor(x)] ?? ".") !== ".");
  return peak >= 0 && y >= peak && y < rainierRows.length;
}
