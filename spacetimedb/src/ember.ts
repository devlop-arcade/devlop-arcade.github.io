// Shared deterministic rules. The database supplies the clock, identity and both saved states.
export const places = [
  "Hearthwick",
  "Moss Vault",
  "Cinder Mine",
  "Star Crypt",
  "Willowmere",
  "Coppersong Vale",
  "Frostfell",
];
export const danger = (z: number) => (z >= 4 ? z - 3 : z);
export const outdoors = (z: number) => !z || z >= 4;
export const gates = "123456";
export const dayLength = 12 * 60 * 1000;
export const night = (now: number) => now % dayLength >= dayLength * 0.625;
export const hour = (now: number) =>
  ["Dawn", "Day", "Day", "Day", "Dusk", "Night", "Night", "Night"][
    Math.floor(((now % dayLength) / dayLength) * 8)
  ];
export const chronicles = [
  "The miller left a lantern burning for the lost ferry. Follow its light east over the weir.",
  "The orchard grew from a single coal. The keeper buried the bell where the river forks.",
  "We rang the bell until the mountain answered. Carry its echo to the town beacon.",
];
export const loot = [
  ["Cracked teacup", "The glaze still smells of cinnamon."],
  ["Bent fork", "One tine points north."],
  ["Moth-eaten scarf", "Embroidered with tiny bees."],
  ["Tarnished cog", "The mill still uses this size."],
  ["Wax stub", "Smells faintly of the chapel."],
  ["Odd sock", "A hole just big enough for a mouse."],
  ["Chipped tankard", "Engraved with the innkeeper’s initials."],
  ["Rusted horseshoe", "A little luck left in it."],
  ["Clockwork beetle", "Its legs move in moonlight."],
  ["Smoke pearl", "Cool even in the forge."],
  ["Green glass eye", "It watches the ferry."],
  ["Fire opal", "An ember trapped in stone."],
  ["Silver bell", "No clapper, yet it hums."],
  ["Key without teeth", "A key to a door made of mist."],
  ["Star in a bottle", "It beats like a second heart."],
  ["Sleeping compass", "At midnight its needle points down."],
];
export function rarity(i: number) {
  return i < 8 ? 0 : i < 11 ? 1 : i < 13 ? 2 : 3;
}
export const grades = ["Common", "Uncommon", "Rare", "Mythic"];
export const price = (i: number) => [2, 6, 14, 32][rarity(i)];
export const yieldOf = (i: number) => [1, 2, 4, 9][rarity(i)];
export const beacon = (w: World) => w.beacon?.hp ?? 0;
export const goal = 12;

export const relicGear = [
  {
    id: "staff",
    name: "Stormglass staff",
    cost: 2,
    coins: 3,
    story:
      "Fire focused bolts across the river. Cast during a flash for extra damage.",
  },
  {
    id: "boots",
    name: "Swallow boots",
    cost: 4,
    coins: 5,
    story: "Jump again in midair. Hold a direction to cross the river.",
  },
  {
    id: "ring",
    name: "Ring of springs",
    cost: 5,
    coins: 7,
    story: "Restore 4 HP after each monster kill.",
  },
] as const;
export const eventDay = (now: number) => Math.floor(now / dayLength);
export const lights = (w: World, now: number) =>
  w.lanterns?.until === eventDay(now) ? w.lanterns.hp : 0;
export const festival = (w: World, now: number) => lights(w, now) >= 5;
export const bite = (start: number) => 1500 + (start % 1600);
export const marketPrice = (id: number) =>
  price(id) + Math.ceil(price(id) * 0.5);
export const lotKey = (id: number) => "market/" + id;
export const atMarket = (h: Hero) =>
  sites[h.z].some((n) => n.c === "M" && near(n, h));
export function consign(h: Hero, w: World, id: number, item: number) {
  if (
    !atMarket(h) ||
    h.lot ||
    !loot[item] ||
    !(h.finds[item] > 0) ||
    w[lotKey(id)]
  )
    throw Error("Unavailable trade.");
  if (!--h.finds[item]) delete h.finds[item];
  h.lot = id;
  w[lotKey(id)] = { hp: item, until: marketPrice(item) };
  h.note =
    "Listed " + loot[item][0] + ". Proceeds go directly to your home vault.";
}
export function settle(
  h: Hero,
  seller: Hero,
  w: World,
  id: number,
  item: number,
) {
  const lot = w[lotKey(id)];
  if (!atMarket(h) || !lot || lot.hp !== item || seller.lot !== id)
    throw Error("This listing has changed.");
  if (seller === h) h.note = "Listing withdrawn.";
  else {
    if (h.pack.coins < lot.until)
      throw Error("You need " + lot.until + " coins.");
    h.pack.coins -= lot.until;
    seller.vault.coins += lot.until;
    seller.note =
      loot[item][0] + " sold! +" + lot.until + " coins in your vault.";
    h.note = "Bought " + loot[item][0] + ".";
  }
  h.finds[item] = (h.finds[item] || 0) + 1;
  seller.lot = 0;
  delete w[lotKey(id)];
}

export function restore(h: Hero) {
  if (!Number.isFinite(h.x)) warp(h, 0);
  h.hitAt ??= 0;
  h.attack ??= 0;
  h.roll ??= 0;
  h.finds ??= {};
  h.stored ??= {};
  h.pack.scrap ??= 0;
  h.vault.scrap ??= 0;
  h.runes ??= 0;
  h.sage ??= false;
  h.boons ??= 0;
  for (const piece of relicGear) {
    h.pack[piece.id] ??= 0;
    h.vault[piece.id] ??= 0;
  }
  h.magic ??= false;
  h.spring ??= false;
  h.mend ??= false;
  h.lot ??= 0;
  h.cast ??= 0;
  h.anvil ??= 0;
  h.fish ??= 0;
  h.trophy ??= false;
  h.cool ??= 0;
  h.volley ??= 0;
  // Old positions can be inside a newly built wall.
  if (!h.halls && !outdoors(h.z)) warp(h, h.z);
  h.halls = 1;
  h.chain ??= 0;
  h.hit ??= -1;
  h.damage ??= 0;
  h.perfect ??= false;
  h.parried ??= -1;
  h.guardUntil ??= 0;
  h.bearing ??= h.face;
  return h;
}
export const jobs: Record<string, string> = {
  "4": places[4],
  "5": places[5],
  "6": places[6],
  b: "Oak barrel",
  s: "Lost luggage",
  L: "The old beacon",
  i: "Wayside inscription",
  D: "Juniper’s mill",
  U: "The copper kiln",
  V: "The snowbound chapel",
  P: "Ferry dock",
  H: "Home",
  F: "Fern · Forester",
  B: "Bram · Smith",
  A: "Ada · Apothecary",
  K: "Kit · Quarry master",
  R: "Rue · Ranger",
  M: "Milo · Merchant",
  T: "Pine",
  o: "Copper seam",
  C: "Treasure",
  E: "Return gate",
  "1": places[1],
  "2": places[2],
  "3": places[3],
};
export const beasts = [
  "",
  "Mossling",
  "Cinder imp",
  "Wisp",
  "Reed slime",
  "Foxfire",
  "Ice moth",
];
export const bosses = [
  "",
  "Briar King",
  "Iron Maw",
  "Star Warden",
  "Ferryman",
  "Old Ash",
  "Rime Giant",
];
export type Point = { x: number; y: number };
export type Site = Point & { c: string; id: number };
export const span = (z: number) => (z === 0 ? 740 : z < 4 ? 1024 : 1560);
export const depth = (z: number) => (z === 0 ? 590 : z < 4 ? 820 : 1170);
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export const river = (z: number, y: number) =>
  span(z) * 0.5 + 46 * Math.sin(y / 88 + z) + 23 * Math.cos(y / 37);
export const bridges = (z: number) => [
  145,
  Math.round(depth(z) * 0.52),
  depth(z) - 110,
];
export const crossing = (z: number, y: number) =>
  bridges(z).some((k) => Math.abs(k - y) <= 20);
export const water = (z: number, x: number, y: number) =>
  !!z && Math.abs(x - river(z, y)) < 31 && !crossing(z, y);
export const roads = (z: number, x: number, y: number) => {
  if (!z)
    return Math.min(
      Math.abs(x - 375 - 14 * Math.sin(y / 47)),
      Math.abs(y - 304 - 12 * Math.sin(x / 62)),
      x > 170 && x < 590 ? Math.abs(y - 139 - 7 * Math.sin(x / 29)) : 999,
      Math.abs(x - 160 - 14 * Math.cos(y / 48)),
      Math.abs(y - 456 - 15 * Math.sin(x / 48)),
    );
  return Math.min(
    ...bridges(z).map((k) => Math.abs(y - k - 10 * Math.sin(x / 83 + k))),
    Math.abs(x - 135 - Math.sin(y / 65) * 22),
    Math.abs(x - span(z) + 153 + 24 * Math.cos(y / 81)),
  );
};
// The sanctum door and walls share one set of footprints for art, sight and movement.
export type Wall = [number, number, number, number];
export const door: Wall = [715, 147, 30, 85];
const rampart: Wall[] = [
  [715, 0, 30, 147],
  [715, 232, 30, 110],
  [745, 312, 279, 30],
];
export const walls: Wall[][] = [
  [],
  [
    ...rampart,
    [0, 265, 126, 28],
    [219, 265, 142, 28],
    [332, 293, 29, 69],
    [0, 543, 214, 28],
    [304, 543, 88, 28],
    [185, 571, 29, 70],
    [622, 559, 30, 80],
    [652, 611, 132, 28],
    [892, 611, 132, 28],
    [883, 401, 31, 91],
  ],
  [
    ...rampart,
    [254, 0, 32, 190],
    [0, 258, 152, 30],
    [254, 258, 136, 30],
    [0, 561, 120, 28],
    [208, 561, 158, 28],
    [208, 589, 31, 72],
    [692, 342, 30, 149],
    [692, 571, 30, 249],
    [822, 458, 202, 30],
    [822, 488, 29, 127],
  ],
  [
    ...rampart,
    [0, 245, 213, 28],
    [305, 245, 66, 28],
    [182, 138, 31, 107],
    [0, 525, 92, 31],
    [183, 525, 195, 31],
    [330, 556, 30, 104],
    [183, 652, 30, 168],
    [661, 342, 30, 166],
    [661, 508, 125, 30],
    [873, 508, 151, 30],
    [661, 627, 125, 30],
    [755, 657, 31, 163],
  ],
];
export const trials = [
  { title: "", marks: [], clue: "" },
  {
    title: "The waking garden",
    marks: ["Root", "Bloom", "Rain"],
    clue: "Wake the three stones in order. First I sleep below the earth. Then I drink from the clouds. Last, the bees find me.",
  },
  {
    title: "The cold furnace",
    marks: ["Coal", "Bellows", "Flue"],
    clue: "Light all three burners. Coal flips the bellows too. The bellows flip the flue. Only the flue turns alone.",
  },
  {
    title: "The lost navigator",
    marks: ["Dusk", "Tide", "Dawn"],
    clue: "Turn each dial clockwise. Dusk faces sunset. Tide points south. Dawn greets the rising sun.",
  },
];
export const marks = "qrv";
export const bearings = ["N", "E", "S", "W"];
export const solved = [0, 3, 7, 27]; // W + S * 4 + E * 16
export function dial(state: number, i: number) {
  return (state >> (i * 2)) & 3;
}
export function trialState(w: World, z: number, now: number) {
  const r = w["trial/" + z];
  return r && (!r.until || r.until > now) ? r.hp : 0;
}
export const unlocked = (w: World, z: number, now: number) =>
  outdoors(z) || trialState(w, z, now) === solved[z];
export function glowing(z: number, state: number, i: number) {
  return z === 1
    ? [0, 2, 1][i] < state
    : z === 2
      ? !!(state & (1 << i))
      : dial(state, i) === dial(solved[z], i);
}
function turn(w: World, z: number, i: number, now: number) {
  const key = "trial/" + z;
  let state = trialState(w, z, now);
  if (state === solved[z]) return "The sanctum is already open.";
  if (z === 1) {
    if (glowing(z, state, i)) return "This stone is awake.";
    state = [0, 2, 1][state] === i ? state + 1 : 0;
  } else if (z === 2) state ^= [3, 6, 4][i];
  else state += (dial(state, i) === 3 ? -3 : 1) << (i * 2);
  w[key] = { hp: state, until: 0 };
  if (state === solved[z])
    return "The northeast gate opens for everyone. Face the " + bosses[z] + "!";
  const name = trials[z].marks[i];
  return z === 1
    ? state
      ? name + " awakens · " + state + "/3"
      : "The garden falls asleep. Start with the root."
    : z === 2
      ? name +
        " turned · " +
        [0, 1, 2].filter((j) => glowing(z, state, j)).length +
        "/3 burners lit"
      : name + " now faces " + bearings[dial(state, i)] + ".";
}
export function inside(wall: Wall, x: number, y: number) {
  const [a, b, width, height] = wall;
  return x >= a && x <= a + width && y >= b && y <= b + height;
}
export function stone(w: World, z: number, x: number, y: number, now: number) {
  return (
    !outdoors(z) &&
    (walls[z].some((a) => inside(a, x, y)) ||
      (inside(door, x, y) && !unlocked(w, z, now)))
  );
}
export function inSight(
  w: World,
  z: number,
  a: Point,
  b: Point,
  now: number,
  margin = 0,
) {
  if (outdoors(z)) return true;
  // Clip the segment to each solid rectangle, including corner grazes.
  const crosses = ([x, y, width, height]: Wall) => {
    let lo = 0,
      hi = 1;
    for (const [v, d, min, max] of [
      [a.x, b.x - a.x, x - margin, x + width + margin],
      [a.y, b.y - a.y, y - margin, y + height + margin],
    ]) {
      if (!d) {
        if (v < min || v > max) return false;
        continue;
      }
      const l = (min - v) / d,
        r = (max - v) / d;
      lo = Math.max(lo, Math.min(l, r));
      hi = Math.min(hi, Math.max(l, r));
      if (lo > hi) return false;
    }
    return true;
  };
  return !walls[z].some(crosses) && (unlocked(w, z, now) || !crosses(door));
}
function build(z: number) {
  const a: Site[] = [];
  const put = (c: string, x: number, y: number) =>
    a.push({ c, x, y, id: a.length });
  if (!z) {
    put("H", 283, 269);
    put("b", 318, 320);
    put("L", 391, 262);
    put("M", 478, 285);
    put("F", 137, 319);
    put("B", 238, 425);
    put("K", 513, 408);
    put("R", 350, 165);
    put("A", 600, 236);
    put("1", 240, 97);
    put("2", 390, 82);
    put("3", 530, 93);
    put("4", 194, 509);
    put("5", 379, 526);
    put("6", 557, 500);
    put("P", 90, 423);
    put("s", 412, 365);
    put("b", 501, 319);
    put("s", 220, 205);
    put("b", 172, 400);
    for (const [x, y] of [
      [84, 80],
      [112, 179],
      [119, 207],
      [201, 262],
      [239, 346],
      [325, 393],
      [489, 209],
      [641, 130],
      [671, 360],
      [89, 483],
      [610, 485],
      [70, 287],
      [85, 339],
      [452, 455],
      [570, 364],
      [137, 499],
      [271, 534],
    ])
      put("T", x, y);
    return a;
  }
  const W = span(z),
    D = depth(z),
    mid = bridges(z)[1];
  put("E", 72, mid);
  put("b", 164, mid + 32);
  put("g", 241, mid - 4);
  put("C", z < 4 ? 948 : W - 96, 83);
  put("G", z < 4 ? 870 : W - 149, z < 4 ? 180 : 126);
  put("o", 183, mid - 78);
  put("s", 130, mid - 50);
  put("C", W - 170, D - 154);
  put("C", z === 2 ? 351 : W * 0.27, 111);
  put("P", Math.floor(river(z, 304)) - 54, 304);
  if (z < 4) {
    // The first ten sites retain their historic keys. Later sites belong to these halls.
    const chambers: [string, number, number][][] = [
      [],
      [
        ["q", 136, 163],
        ["r", 295, 681],
        ["v", 830, 555],
        ["g", 320, 188],
        ["g", 135, 723],
        ["g", 677, 407],
        ["g", 921, 738],
        ["b", 82, 73],
        ["s", 118, 613],
        ["o", 348, 746],
        ["o", 672, 107],
        ["b", 968, 455],
        ["s", 727, 711],
        ["g", 341, 494],
      ],
      [
        ["q", 119, 122],
        ["r", 142, 709],
        ["v", 938, 571],
        ["g", 322, 205],
        ["g", 309, 713],
        ["g", 761, 516],
        ["g", 911, 400],
        ["g", 662, 690],
        ["g", 323, 496],
        ["b", 85, 620],
        ["o", 81, 202],
        ["o", 650, 122],
        ["o", 930, 734],
        ["s", 609, 530],
        ["b", 787, 411],
      ],
      [
        ["q", 110, 166],
        ["r", 98, 708],
        ["v", 937, 704],
        ["g", 330, 188],
        ["g", 287, 626],
        ["g", 683, 137],
        ["g", 777, 392],
        ["g", 858, 586],
        ["g", 332, 470],
        ["g", 666, 721],
        ["o", 87, 80],
        ["b", 320, 338],
        ["s", 262, 747],
        ["s", 966, 410],
        ["o", 728, 587],
      ],
    ];
    for (const [c, x, y] of chambers[z]) put(c, x, y);
    return a;
  }
  if (z >= 4) {
    put("i", W - 214, 204);
    put("M", 152, D - 137);
    put("A", W - 125, mid - 83);
    put(String(z === 6 ? 4 : z + 1), 118, 96);
    put(String(z === 4 ? 6 : z - 1), W - 88, D - 96);
  }
  // Irregular clearings with a path around every obstacle. Site IDs are save keys.
  let seed = 2671 + z * 189;
  function sample(n: number) {
    seed = (seed * 16807) % 2147483647;
    return Math.floor((n * seed) / 2147483647);
  }
  for (let i = 0; i < 470; i++) {
    const x = 55 + sample(W - 110),
      y = 55 + sample(D - 110);
    if (
      Math.abs(x - river(z, y)) < 62 ||
      a.some((t) => distance(t, { x, y }) < 82)
    )
      continue;
    const pool = "TTTg#oTbsg#bTT";
    const c = pool[sample(pool.length)];
    if ((c === "#" || c === "T") && roads(z, x, y) < 28) continue;
    put(c, x, y);
  }
  if (z >= 4) {
    // Append, never reorder old harvest and combat IDs.
    let y = mid + 109;
    while (a.some((t) => distance(t, { x: 130, y }) < 58)) y += 8;
    put("DUV"[z - 4], 130, y);
  }
  return a;
}
export const sites = places.map((_, z) => build(z));
export const locate = (z: number, c: string) =>
  sites[z].findIndex((a) => a.c === c);
export const spawn = (z: number) =>
  z ? { x: 121, y: bridges(z)[1] } : { x: 356, y: 307 };
export function warp(h: Hero, z: number) {
  Object.assign(h, spawn(z), {
    z,
    jump: 0,
    air: 0,
    face: 16,
    hitAt: 0,
    chain: 0,
    attack: 0,
    hit: -1,
    parried: -1,
    guardUntil: 0,
    roll: 0,
    anchor: spawn(z),
  });
}
export const angle = (n: number) => (n * Math.PI) / 32;
export const bearing = (x: number, y: number) =>
  Math.round((Math.atan2(y, x) * 32) / Math.PI + 64) % 64;
export const near = (a: Point, b: Point) => distance(a, b) <= 47;
export const keyFor = (z: number, id: number) =>
  (!outdoors(z) && id >= 10 ? "hall/" : "land/") + z + "/" + id;
export const hostile = (c: string) => c === "G" || c === "g";
export const period = (z: number, boss: boolean) =>
  2500 - 140 * danger(z) - (boss ? 375 : 0);
// Local coordinates. Rendering and damage use the same primitives.
export type Hazard =
  | { kind: "pulse"; x: number; y: number; radius: number; hole: number }
  | { kind: "line"; angle: number; length: number; width: number };
function pulse(radius: number, hole = 0, x = 0, y = 0): Hazard {
  return { kind: "pulse", x, y, radius, hole };
}
function line(angle: number, length: number, width: number): Hazard {
  return { kind: "line", angle, length, width };
}
function pattern(
  z: number,
  boss: boolean,
  stage: number,
  turn: number,
  id: number,
): [string, Hazard[]] {
  const a = (((turn + id) % 4) * Math.PI) / 4;
  if (outdoors(z)) return ["Burst", [pulse(boss ? 62 : 43)]];
  if (!boss) {
    if (z === 1) return ["Spores", [pulse(43)]];
    if (z === 2) return ["Sear", [line(a, 98, 16)]];
    return ["Echo", [pulse(88, 35)]];
  }
  const second = stage === 2,
    even = turn % 2 === 0;
  if (z === 1) {
    if (second && even) return ["Briar cage", [pulse(168, 47)]];
    return ["Root slam", [pulse(second ? 97 : 73)]];
  }
  if (z === 2) {
    const r = even ? 0 : Math.PI / 4;
    const rays = [line(r, 176, 18), line(r + Math.PI / 2, 176, 18)];
    if (second) rays.push(pulse(51));
    return [second ? "Molten cross" : "Anvil cross", rays];
  }
  const stars: Hazard[] = [pulse(43)];
  for (let i = 0; i < 6; i++) {
    const t = (i * Math.PI) / 3 + (even ? 0 : Math.PI / 6);
    stars.push(
      pulse(second ? 46 : 33, 0, Math.cos(t) * 103, Math.sin(t) * 103),
    );
  }
  if (second && even) return ["Eclipse", [pulse(180, 49), pulse(22)]];
  return ["Starfall", stars];
}
export function threatened(n: ReturnType<typeof node>, h: Point) {
  // The guardian's ward keeps its attacks within the inlaid court.
  if (n.guardian && (h.x < 745 || h.y > 312)) return false;
  const x = h.x - n.x,
    y = h.y - n.y;
  return n.hazards.some((k) => {
    if (k.kind === "pulse") {
      const d = Math.hypot(x - k.x, y - k.y);
      return d <= k.radius && d >= k.hole;
    }
    const dx = Math.cos(k.angle),
      dy = Math.sin(k.angle);
    return (
      Math.abs(x * dx + y * dy) <= k.length &&
      Math.abs(y * dx - x * dy) <= k.width
    );
  });
}
export function node(w: World, z: number, id: number, now: number) {
  const t = sites[z][id];
  if (!t) throw Error("Unknown destination.");
  const { c } = t,
    r = w[keyFor(z, id)],
    boss = c === "G";
  const wait = Math.max(0, (r?.until ?? 0) - now);
  const hp = r && !r.until ? r.hp : health(z, c);
  const index = marks.indexOf(c);
  const name =
    index >= 0
      ? trials[z].marks[index]
      : ((c === "g" ? beasts[z] : boss ? bosses[z] : jobs[c]) ?? "");
  const guardian = boss && !outdoors(z);
  const locked = guardian && !unlocked(w, z, now);
  const stage = guardian && hp <= health(z, c) / 2 ? 2 : 1;
  const duration = period(z, boss) - (stage === 2 ? 205 : 0);
  const transition = guardian ? w["wake/" + z]?.until || 0 : 0;
  const age = now - transition;
  const resting = locked || (guardian && age < 1200);
  const elapsed = transition ? Math.max(0, age - 1200) + 340 : now + id * 383;
  const phase = elapsed % duration;
  const turn = Math.floor(elapsed / duration) - (phase < 320 ? 1 : 0);
  const [move, hazards]: [string, Hazard[]] =
    hostile(c) && !resting ? pattern(z, boss, stage, turn, id) : ["", []];
  const warning = guardian ? 880 : 660;
  const warn = !!hazards.length && phase > duration - warning;
  const perfect = warn && phase > duration - 445;
  const impact = !!hazards.length && phase < 320;
  // Foes hold still throughout the warning and its impact.
  const drift =
    hostile(c) && !guardian
      ? Math.max(
          0,
          Math.min(1, (phase - 330) / 300, (duration - phase - warning) / 300),
        )
      : 0;
  const offset = Math.round(19 * drift * Math.sin(now * 0.002 + id));
  return {
    ...t,
    x: t.x + (z === 2 ? 0 : offset),
    y:
      t.y +
      (z === 2
        ? offset
        : z === 3
          ? Math.round(14 * drift * Math.cos(now * 0.002 + id))
          : 0),
    wait,
    hp,
    name,
    phase,
    stage,
    move,
    hazards,
    warn,
    perfect,
    impact,
    locked,
    resting,
    guardian,
  };
}
export function blocked(
  w: World,
  z: number,
  x: number,
  y: number,
  now: number,
) {
  if (stone(w, z, x, y, now)) return true;
  return sites[z].some(
    (s) =>
      "#TH".includes(s.c) &&
      Math.abs(x - s.x) < 39 &&
      Math.abs(y - s.y) < 25 &&
      (s.c === "H"
        ? Math.abs(x - s.x) < 35 && y <= s.y + 2
        : distance({ x, y }, s) < (s.c === "#" ? 23 : 10)) &&
      !(w[keyFor(z, s.id)]?.until > now),
  );
}
export function advance(h: Hero, w: World, now: number, dir: number, run = 12) {
  h.face = dir;
  const z = h.z,
    dx = Math.cos(angle(dir)),
    dy = Math.sin(angle(dir));
  for (let i = 0; i < run; i++) {
    const clear = (x: number, y: number) =>
      x >= 22 &&
      y >= 33 &&
      x <= span(z) - 22 &&
      y <= depth(z) - 18 &&
      !blocked(w, z, x, y, now) &&
      (!water(z, x, y) || h.air > now);
    if (clear(h.x + dx, h.y)) h.x += dx;
    if (clear(h.x, h.y + dy)) h.y += dy;
  }
  if (!water(z, h.x, h.y)) h.anchor = { x: h.x, y: h.y };
}
export function visible(h: Hero, now: number) {
  const lift = Math.round(
    Math.max(0, Math.sin(((h.air - now) * Math.PI) / 560)) * 18,
  );
  return (
    Math.round(h.x) +
    2048 * Math.round(h.y) +
    4194304 *
      (h.face +
        (h.magic ? 128 : 0) +
        (h.spring ? 256 : 0) +
        (h.mend ? 512 : 0) +
        64 * (h.air > now ? (lift > 8 ? 1 : 0) : 0))
  );
}
export function unpack(p: number) {
  return {
    x: p % 2048,
    y: (p >>> 11) % 2048,
    face: (p >>> 22) % 64,
    airborne: !!((p >>> 28) & 1),
    magic: !!((p >>> 29) & 1),
    spring: !!((p >>> 30) & 1),
    mend: !!(p >>> 31),
  };
}
export type NodeState = { hp: number; until: number };
export type World = Record<string, NodeState>;
export const bag = () => ({
  staff: 0,
  boots: 0,
  ring: 0,
  scrap: 0,
  wood: 0,
  ore: 0,
  coins: 0,
  potions: 0,
  blade: 0,
  coat: 0,
  axe: 0,
  relics: 0,
});
export const create = (look: number) => ({
  finds: {} as Record<number, number>,
  stored: {} as Record<number, number>,
  magic: false,
  spring: false,
  mend: false,
  lot: 0,
  cast: 0,
  anvil: 0,
  cool: 0,
  volley: 0,
  halls: 1,
  chain: 0,
  hit: -1,
  damage: 0,
  perfect: false,
  parried: -1,
  guardUntil: 0,
  bearing: 16,
  fish: 0,
  trophy: false,
  runes: 0,
  sage: false,
  boons: 0,
  look,
  z: 0,
  ...spawn(0),
  face: 16,
  jump: 0,
  air: 0,
  roll: 0,
  attack: 0,
  hitAt: 0,
  anchor: spawn(0),
  hp: 20,
  pack: bag(),
  vault: bag(),
  renown: 0,
  kills: 0,
  contract: false,
  bounty: 0,
  seals: 0,
  quest: false,
  champion: false,
  deaths: 0,
  note: "Break the oak barrel by the beacon. Milo buys what you find.",
});
export type Hero = ReturnType<typeof create>;
export const countSeals = (h: Hero) =>
  [1, 2, 4].filter((k) => h.seals & k).length;
export const maxHp = (h: Hero) => 20 + 4 * h.pack.coat + (h.champion ? 4 : 0);
export const reach = (h: Hero) => (h.magic && h.pack.staff ? 170 : 51);
export const health = (z: number, c: string) =>
  c === "G"
    ? outdoors(z)
      ? 10 + danger(z) * 6
      : 18 + z * 12
    : 2 + danger(z) * 3;
export type Offer = { code: string; label: string };
export function offers(h: Hero, c: string): Offer[] {
  const b = h.pack;
  const upgrade = (k: "blade" | "axe" | "coat", label: string) => {
    const level = b[k] + 1;
    return {
      code: k,
      label:
        level > 3
          ? label + " · max"
          : label +
            " " +
            level +
            " · " +
            3 * level +
            " coins + " +
            (level > 1 ? level + " ore" : "2 wood"),
    };
  };
  switch (c) {
    case "L":
      return [
        { code: "build", label: "Repair · give 2 wood + 1 scrap" },
        {
          code: "lore",
          label: h.sage
            ? "Chronicle complete"
            : "Return all three inscriptions",
        },
      ];
    case "H":
      return [
        { code: "rest", label: "Rest · full heal" },
        { code: "store", label: "Store loot + best gear" },
        { code: "take", label: "Take stored items" },
      ];
    case "F":
      return [
        { code: "wood", label: "Deliver 2 wood · earn 5 coins" },
        upgrade("axe", "Axe"),
      ];
    case "K":
      return [
        { code: "ore", label: "Deliver 2 ore · earn 9 coins" },
        {
          code: "seals",
          label: h.champion
            ? "Guardian quest complete"
            : h.quest
              ? "Turn in guardian seals · " + countSeals(h) + "/3"
              : "Take quest · three guardians",
        },
      ];
    case "D":
    case "U":
    case "V":
      return [
        {
          code: "restore",
          label: [
            "Mend the wheel · 3 wood",
            "Rebuild the flue · 3 ore",
            "Relight the altar · 2 tonics",
          ][h.z - 4],
        },
        {
          code: "blessing",
          label: [
            "Collect flour money · 15 coins",
            "Take tempered steel · 6 scrap",
            "Receive the blessing · 3 tonics",
          ][h.z - 4],
        },
      ];
    case "P":
      return [
        {
          code: "ferry",
          label: h.z ? "Sail to the east bank" : "Take the boat to Willowmere",
        },
        ...[13, 14, 15].map((i) => ({
          code: "give" + i,
          label: "Donate " + loot[i][0],
        })),
        { code: "cast", label: "Cast line" },
        { code: "reel", label: "Reel in" },
        {
          code: "catch",
          label: h.trophy
            ? "Angler’s medal earned"
            : "Claim reward · catch 3 fish (" + Math.min(h.fish, 3) + "/3)",
        },
      ];
    case "B":
      return [
        ...relicGear.map((g) => ({
          code: g.id,
          label:
            g.name +
            (b[g.id]
              ? " · owned"
              : " · " + g.cost + " scrap + " + g.coins + " coins"),
        })),
        { code: "temper", label: "Heat scrap · timing challenge" },
        { code: "hammer", label: "Hammer now" },
        upgrade("blade", "Blade"),
        upgrade("coat", "Armor"),
      ];
    case "M":
      return [
        { code: "trade", label: "Sell 1 relic · earn 16 coins" },
        { code: "buy", label: "Buy 1 ore · pay 5 coins" },
      ];
    case "R":
      return [
        {
          code: "hunt",
          label: h.contract
            ? "Claim bounty · " + h.bounty + "/3 foes"
            : "Take quest · defeat 3 foes",
        },
      ];
    case "A":
      return [
        { code: "brew", label: "Buy a tonic · pay 2 coins" },
        { code: "heal", label: "Full heal · pay 1 wood" },
      ];
    default:
      return [];
  }
}
export function act(h: Hero, w: World, now: number, action: string, p: number) {
  restore(h);
  const b = h.pack,
    z = h.z,
    d = danger(z);
  if (!Number.isInteger(p) || p < 0 || p > 4095) throw Error("Beyond the map.");

  const check = (ok: boolean, msg: string) => {
    if (!ok) throw Error(msg);
  };
  const say = (s: string) => (h.note = s);
  const remove = (ms: number) => (w[keyFor(z, p)] = { until: now + ms, hp: 0 });
  const earn = (coins: number, renown: number) => {
    b.coins += coins;
    h.renown += renown;
  };
  function light() {
    if (night(now) && !festival(w, now))
      w.lanterns = { hp: lights(w, now) + 1, until: eventDay(now) };
  }
  function drop(boss = false) {
    const roll = (Math.floor(now / 137) + p * 37 + z * 11) % 100;
    const tier = boss
      ? Math.max(2, roll > 79 ? 3 : 2)
      : roll < (beacon(w) >= goal ? 8 : 3) + (festival(w, now) ? 12 : 0)
        ? 3
        : roll < 15
          ? 2
          : roll < 37
            ? 1
            : 0;
    const index =
      [0, 8, 11, 13][tier] +
      ((p + z + Math.floor(now / 60000)) % [8, 3, 2, 3][tier]);
    h.finds[index] = (h.finds[index] || 0) + 1;
    return loot[index][0] + " · " + grades[tier];
  }
  // Never leave a returning hero trapped behind a resealed door.
  if (!outdoors(z) && h.x >= door[0] && h.y < 312 && !unlocked(w, z, now)) {
    Object.assign(h, {
      x: 675,
      y: 189,
      anchor: { x: 675, y: 189 },
      air: 0,
      jump: 0,
    });
    say("The guardian has returned. The stones have gone dark.");
    return;
  }
  if (["sell", "salvage"].includes(action)) {
    check(!!loot[p] && h.finds[p] > 0, "You do not carry that item.");
    if (action === "sell") {
      check(
        sites[z].some((q) => q.c === "M" && near(q, h)),
        "Visit Milo to sell.",
      );
      b.coins += price(p);
      say("Sold " + loot[p][0] + " · +" + price(p) + " coins");
    } else {
      b.scrap += yieldOf(p);
      say(loot[p][0] + " · +" + yieldOf(p) + " scrap");
    }
    if (!--h.finds[p]) delete h.finds[p];
    return;
  }
  function hurt(amount: number) {
    h.hp -= Math.max(1, amount - h.pack.coat);
    if (h.hp <= 0) {
      h.magic = h.mend = h.spring = false;
      h.cast = h.anvil = 0;
      h.pack = bag();
      h.finds = {};
      warp(h, 0);
      h.hp = maxHp(h);
      h.deaths++;
      say(
        "You fell. All carried items and gear were lost. Your vault is safe.",
      );
    } else say(h.note + "  −" + Math.max(1, amount - h.pack.coat) + " HP");
  }
  if (action === "equip") {
    const piece = relicGear[p];
    check(!!piece && !!b[piece.id], "You need that piece of gear.");
    const slot = (["magic", "spring", "mend"] as const)[p];
    h[slot] = !h[slot];
    say((h[slot] ? "Equipped " : "Removed ") + piece.name + ".");
    return;
  }
  if (action === "wave") {
    say("You wave hello.");
    return;
  }
  if (action === "tonic") {
    check(b.potions > 0, "Buy a tonic from Ada.");
    check(h.hp < maxHp(h), "Already at full health.");
    b.potions--;
    h.hp = Math.min(maxHp(h), h.hp + 12);
    say("Tonic used. Health restored.");
    return;
  }
  if (action === "look") {
    check(
      !z && near(h, sites[0][0]) && p < 64 && p >= 0,
      "Visit home to change your look.",
    );
    h.look = p;
    say("New look saved.");
    return;
  }
  if (h.air <= now) {
    h.jump = 0;
    if (water(z, h.x, h.y)) Object.assign(h, h.anchor);
  }
  if (action === "dash") {
    check(now - h.roll >= 1050 && p < 64, "Roll recharging.");
    h.roll = now;
    advance(h, w, now, p, 52);
    return;
  }
  if (action === "move" || action === "jump") {
    check(p <= 64, "Bad direction.");
    if (action === "jump") {
      check(
        now >= h.air ||
          (h.spring && !!b.boots && h.jump === 1 && h.air - now < 420),
        "Jump recovering.",
      );
      h.air = now + 560;
      h.jump++;
    }
    if (p < 64) advance(h, w, now, p);
  }
  if (z && now >= h.air && now - h.roll >= 360 && now - h.hitAt >= 800) {
    for (const t of sites[z]) {
      if (!hostile(t.c) || distance(t, h) > 185) continue;
      const n = node(w, z, t.id, now);
      if (n.wait || !n.impact || !threatened(n, h) || !inSight(w, z, n, h, now))
        continue;
      if (h.parried === n.id && now < h.guardUntil) continue;
      h.hitAt = now;
      say(n.name + " hits!");
      hurt(d * 2 + (n.c === "G" ? 3 : 0) + (n.stage === 2 ? 2 : 0));
      return;
    }
  }
  if (action === "move" || action === "jump") return;
  const magic = !!(h.magic && b.staff);
  const poised = now - h.attack >= 625;
  if (action === "strike") {
    check(p < 64 && now >= h.cool, "Weapon recovering.");
    h.cool = now + (magic ? 730 : 365);
    h.volley = magic ? 170 : 0;
    h.face = h.bearing = p;
    h.chain = magic || now - h.attack > 1100 ? 0 : h.chain % 3;
    h.attack = now;
    h.hit = -1;
    h.perfect = false;
    h.damage = 0;
    let best = Infinity,
      enemy = -1;
    for (const t of sites[z]) {
      if (!hostile(t.c) && t.c !== "b") continue;
      const n = node(w, z, t.id, now),
        dist = distance(n, h);
      if (
        n.wait ||
        n.locked ||
        (n.guardian && h.x < 745) ||
        dist >= best ||
        dist > reach(h) ||
        !inSight(w, z, h, n, now)
      )
        continue;
      if (
        dist > 10 &&
        Math.cos(angle(p) - Math.atan2(n.y - h.y, n.x - h.x)) <
          (magic ? 0.961 : 0.35)
      )
        continue;
      enemy = t.id;
      best = dist;
    }
    if (enemy < 0) {
      h.chain = 0;
      say(magic ? "The bolt fades." : "Your blade cuts the air.");
      return;
    }
    p = enemy;
    if (magic) h.volley = best;
  }
  const n = node(w, z, p, now),
    { c, hp, wait, name } = n;
  check(action === "strike" || near(h, n), "Move closer first.");
  check(inSight(w, z, h, n, now), "A wall blocks your way.");
  check(action === "strike" || !hostile(c), "Use your weapon.");
  check(!wait, "Already gathered. Try again later.");
  if (action === "use" || action === "strike") {
    if (marks.includes(c)) {
      const closed = !unlocked(w, z, now);
      say(turn(w, z, marks.indexOf(c), now));
      if (closed && unlocked(w, z, now)) w["wake/" + z] = { hp: 1, until: now };
      return;
    }
    if (c === "b" || c === "s") {
      if (action === "strike") h.chain = 0;
      remove(c === "b" ? 45 * 60000 : 20 * 60000);
      say((c === "b" ? "Smashed barrel" : "Searched luggage") + " · " + drop());
      return;
    }
    if (c === "i") {
      const bit = 1 << (z - 4);
      if (!(h.runes & bit)) {
        h.runes |= bit;
        earn(3, 15);
      }
      say(chronicles[z - 4]);
      return;
    }
    if (c === "P") {
      say("An old fishing pier. The ferry left years ago.");
      return;
    }
    if (c === "T") {
      const n = 1 + b.axe;
      b.wood += n;
      remove(30000);
      say("Chopped pine · +" + n + " wood");
      return;
    }
    if (c === "o") {
      b.ore += 2;
      remove(45000);
      say("Copper seam · +2 ore");
      return;
    }
    if (c === "C") {
      const boss = locate(z, "G");
      if (p === locate(z, "C") && boss >= 0)
        check(
          !!node(w, z, boss, now).wait,
          "Defeat the " + bosses[z] + " to open this chest.",
        );
      earn(3 * d, 6 * d);
      b.potions++;
      remove(90000);
      say("Treasure! +" + 3 * d + " coins · +1 tonic · " + drop());
      return;
    }
    if (c === "g" || c === "G") {
      const guardian = c === "G" && !outdoors(z);
      if (guardian && n.resting) {
        h.chain = 0;
        say("The guardian is shielded. Prepare to dodge.");
        return;
      }
      const timed = n.perfect;
      h.perfect = timed && poised;
      if (h.perfect) {
        h.parried = p;
        h.guardUntil = now + 765;
      }
      h.hit = p;
      if (!magic) h.chain++;
      const damage =
        (magic ? 5 + Math.floor(b.blade / 2) : 3 + b.blade * 2) +
        (timed ? 4 : 0) +
        (h.chain === 3 ? 4 : 0);
      const threshold = health(z, c) / 2;
      const change = guardian && n.stage === 1 && hp - damage <= threshold;
      h.damage = change ? hp - threshold : Math.min(hp, damage);
      if (hp > h.damage) {
        w[keyFor(z, p)] = { hp: hp - h.damage, until: 0 };
        if (change) w["wake/" + z] = { hp: 2, until: now };
        say(
          change
            ? name +
                " awakens! Phase II · " +
                [
                  "",
                  "Step inside the thorn ring.",
                  "Beware the molten core.",
                  "Stand between the two rings.",
                ][z]
            : (h.perfect ? "Parry! " : timed ? "Perfect! " : "") +
                (h.chain === 3 ? "Finisher! " : "") +
                name +
                " · dealt " +
                h.damage +
                " damage.",
        );
      } else {
        const boss = c === "G";
        remove(boss ? 120000 : 40000);
        if (guardian) {
          w["trial/" + z] = { hp: solved[z], until: now + 120000 };
          delete w["wake/" + z];
        }
        h.kills++;
        light();
        if (h.mend && b.ring) h.hp = Math.min(maxHp(h), h.hp + 4);
        if (h.contract) h.bounty = Math.min(3, h.bounty + 1);
        earn(d * (boss ? 8 : 2), d * (boss ? 50 : 10));
        if (boss) {
          b.relics++;
          if (h.quest && z <= 3) h.seals |= 1 << (z - 1);
        } else b.ore++;
        say(
          name +
            " defeated! +" +
            (boss ? "1 relic" : "1 ore") +
            " · +" +
            d * (boss ? 50 : 10) +
            " renown · " +
            drop(boss),
        );
      }
      return;
    }
    if (gates.includes(c)) {
      warp(h, Number(c));
      say(
        outdoors(h.z)
          ? places[h.z] + " · Dodge the red flash. Return by the blue gate."
          : trials[h.z].title + " · Inspect the three stones in your journal.",
      );
      return;
    }
    if (c === "E") {
      warp(h, 0);
      say("Back in Hearthwick. Secure your loot at home.");
      return;
    }
    throw Error("Choose an action.");
  }
  check(
    offers(h, c).some((o) => o.code === action),
    "No such trade here.",
  );
  switch (action) {
    case "restore": {
      const material = (["wood", "ore", "potions"] as const)[z - 4],
        cost = z === 6 ? 2 : 3;
      check(!w["shrine" + z], "Already restored.");
      check(
        b[material] >= cost,
        "Bring " + cost + " " + material + " to finish the repairs.",
      );
      b[material] -= cost;
      w["shrine" + z] = { hp: 1, until: 0 };
      earn(0, 45);
      say(name + " restored for all travelers. +45 renown");
      break;
    }
    case "blessing": {
      const flag = 1 << (z - 4);
      check(!!w["shrine" + z] && !(h.boons & flag), "No reward to collect.");
      h.boons |= flag;
      if (z === 4) b.coins += 15;
      if (z === 5) b.scrap += 6;
      if (z === 6) b.potions += 3;
      say(
        [
          "Juniper smiles. The bread is warm again.",
          "The kiln keeper gives you six scraps of tempered steel.",
          "The bell rings. Three tonics materialize on the altar.",
        ][z - 4],
      );
      break;
    }
    case "give13":
    case "give14":
    case "give15": {
      const item = Number(action.slice(4)),
        flag = 1 << (item - 13);
      check(
        !((w.ferry?.hp || 0) & flag),
        "This piece has already been fitted.",
      );
      check(h.finds[item] > 0, "Search for this mythic find first.");
      if (!--h.finds[item]) delete h.finds[item];
      w.ferry = { hp: (w.ferry?.hp || 0) | flag, until: 0 };
      earn(0, 35);
      say(
        w.ferry.hp === 7
          ? "The ferry sails once more, for everyone!"
          : "A piece of the ferry restored. +35 renown",
      );
      break;
    }
    case "ferry": {
      check(
        w.ferry?.hp === 7,
        "Restore all three pieces of the lost ferry first.",
      );
      if (!h.z) warp(h, 4);
      const bank = { x: river(h.z, 304) + 47, y: 304 };
      Object.assign(h, bank, { anchor: bank, air: 0, jump: 0 });
      say("The lantern boat carries you east. Seek the guardian in the north.");
      break;
    }
    case "staff":
    case "boots":
    case "ring": {
      const g = relicGear.find((e) => e.id === action)!;
      check(!b[action], "Already in your pack.");
      check(
        b.coins >= g.coins && b.scrap >= g.cost,
        "Need " + g.coins + " coins and " + g.cost + " scrap.",
      );
      b.coins -= g.coins;
      b.scrap -= g.cost;
      b[action] = 1;
      if (action === "staff") h.magic = true;
      if (action === "boots") h.spring = true;
      if (action === "ring") h.mend = true;
      say("Equipped " + g.name + ". " + g.story);
      break;
    }
    case "cast":
      check(!h.cast || now - h.cast > 5200, "The float is already out.");
      h.cast = now;
      say("Wait for the flash, then reel in!");
      break;
    case "reel": {
      check(!!h.cast, "Cast your line first.");
      const time = now - h.cast - bite(h.cast);
      h.cast = 0;
      if (time < 0 || time > 1300) {
        say(
          time < 0
            ? "Too early! The line is empty."
            : "It got away. Cast again.",
        );
        break;
      }
      h.fish++;
      light();
      earn(night(now) ? 5 : 3, 2);
      say(
        (night(now) ? "Moon eel · +5 coins" : "Honey trout · +3 coins") +
          " · Hooked " +
          drop(),
      );
      break;
    }
    case "catch":
      check(!h.trophy && h.fish >= 3, "Catch three fish first.");
      h.trophy = true;
      earn(15, 35);
      b.scrap += 4;
      say("Angler’s medal · +4 scrap, 15 coins and 35 renown!");
      break;
    case "temper":
      check(
        b.scrap > 0 && (!h.anvil || now - h.anvil > 5000),
        "Bring 1 scrap and wait for the iron to cool.",
      );
      b.scrap--;
      h.anvil = now;
      say("Hammer while the iron is gold!");
      break;
    case "hammer": {
      check(!!h.anvil, "Heat scrap first.");
      const t = now - h.anvil;
      h.anvil = 0;
      if (t < 0 || t > 4500 || Math.abs((t % 1400) - 700) > 220) {
        say("The ingot cracked. You lost one scrap.");
        break;
      }
      b.ore += 2;
      earn(0, 2);
      say("Perfect strike · +2 ore!");
      break;
    }
    case "build":
      check(beacon(w) < goal, "The beacon already shines.");
      check(b.wood >= 2 && b.scrap >= 1, "Bring 2 wood and 1 scrap.");
      b.wood -= 2;
      b.scrap--;
      w.beacon = { hp: beacon(w) + 1, until: 0 };
      earn(0, 8);
      say(
        beacon(w) === goal
          ? "The light returns! Better loot for everyone."
          : "Beacon repaired · " + beacon(w) + "/" + goal,
      );
      break;
    case "lore":
      check(
        h.runes === 7 && !h.sage,
        "Seek all three inscriptions in the northeast of the wild lands.",
      );
      h.sage = true;
      earn(50, 120);
      h.finds[15] = (h.finds[15] || 0) + 1;
      say("The last ferryman has come home. +50 coins · Sleeping compass");
      break;
    case "rest":
      h.hp = maxHp(h);
      say("Rested at home.");
      break;
    case "store":
    case "take": {
      const [src, dest] =
        action === "store" ? [h.finds, h.stored] : [h.stored, h.finds];
      for (const k of Object.keys(src)) {
        dest[+k] = (dest[+k] || 0) + src[+k];
        delete src[+k];
      }
      const [from, to] = action === "store" ? [b, h.vault] : [h.vault, b];
      for (const k of Object.keys(from) as (keyof typeof b)[]) {
        if (
          k === "blade" ||
          k === "coat" ||
          k === "axe" ||
          k === "staff" ||
          k === "ring" ||
          k === "boots"
        ) {
          if (from[k] > to[k]) [from[k], to[k]] = [to[k], from[k]];
        } else {
          to[k] += from[k];
          from[k] = 0;
        }
      }
      if (action === "store") h.magic = h.spring = h.mend = false;
      h.hp = Math.min(h.hp, maxHp(h));
      say(
        action === "store"
          ? "Valuables stored at home."
          : "Valuables retrieved.",
      );
      break;
    }
    case "wood":
      check(b.wood >= 2, "Bring Fern 2 wood.");
      b.wood -= 2;
      earn(5, 3);
      say("Timber job done · +5 coins");
      break;
    case "ore":
      check(b.ore >= 2, "Bring Kit 2 ore.");
      b.ore -= 2;
      earn(9, 6);
      say("Quarry job done · +9 coins");
      break;
    case "seals":
      check(!h.champion, "Guardian quest already complete.");
      if (!h.quest) {
        h.quest = true;
        say(
          "Defeat the guardian of each dungeon. Return to Kit for +4 permanent HP.",
        );
        break;
      }
      check(h.seals === 7, "Collect one seal from each guardian.");
      h.quest = false;
      h.champion = true;
      h.hp += 4;
      earn(40, 200);
      say("Guardian quest complete · +4 permanent HP · +200 renown");
      break;
    case "hunt":
      if (!h.contract) {
        h.contract = true;
        h.bounty = 0;
        say("Bounty accepted. Defeat 3 foes in any dungeon.");
        break;
      }
      check(h.bounty >= 3, "Defeat 3 foes, then return.");
      h.contract = false;
      h.bounty = 0;
      earn(12, 25);
      say("Bounty paid · +12 coins · +25 renown");
      break;
    case "trade":
      check(b.relics >= 1, "Bring a relic from a dungeon guardian.");
      b.relics--;
      earn(16, 20);
      say("Relic sold · +16 coins");
      break;
    case "buy":
      check(b.coins >= 5, "Need 5 coins.");
      b.coins -= 5;
      b.ore++;
      say("Bought 1 ore.");
      break;
    case "brew":
      check(b.coins >= 2, "Need 2 coins.");
      b.coins -= 2;
      b.potions++;
      say("Packed a tonic. Use it to restore 12 HP.");
      break;
    case "heal":
      check(b.wood >= 1, "Need 1 wood.");
      b.wood--;
      h.hp = maxHp(h);
      say("Health restored.");
      break;
    case "blade":
    case "axe":
    case "coat": {
      const level = b[action] + 1;
      check(level <= 3, "Fully upgraded.");
      check(
        b.coins >= level * 3 && (level === 1 ? b.wood >= 2 : b.ore >= level),
        "Gather the listed materials first.",
      );
      b.coins -= level * 3;
      if (level === 1) b.wood -= 2;
      else b.ore -= level;
      b[action] = level;
      if (action === "coat") h.hp += 4;
      say("Equipment upgraded to tier " + level + "!");
      break;
    }
  }
}
