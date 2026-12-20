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
export const night = (now: number) => now % dayLength >= dayLength * 0.64;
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
  put("C", W - 96, 83);
  put("G", W - 149, 126);
  put("o", 183, mid - 78);
  put("s", 130, mid - 50);
  put("C", W - 170, D - 154);
  put("C", W * 0.27, 111);
  put("P", Math.floor(river(z, 304)) - 54, 304);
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
  for (let i = 0; i < (z < 4 ? 320 : 470); i++) {
    const x = 55 + sample(W - 110),
      y = 55 + sample(D - 110);
    if (
      Math.abs(x - river(z, y)) < 62 ||
      a.some((t) => distance(t, { x, y }) < 82)
    )
      continue;
    const pool = z < 4 ? "goggbso#gg#b#" : "TTTg#oTbsg#bTT";
    const c = pool[sample(pool.length)];
    if ((c === "#" || c === "T") && roads(z, x, y) < 28) continue;
    put(c, x, y);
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
    roll: 0,
    anchor: spawn(z),
  });
}
export const angle = (n: number) => (n * Math.PI) / 32;
export const bearing = (x: number, y: number) =>
  Math.round((Math.atan2(y, x) * 32) / Math.PI + 64) % 64;
export const near = (a: Point, b: Point) => distance(a, b) <= 47;
export const keyFor = (z: number, id: number) => "land/" + z + "/" + id;
export const hostile = (c: string) => c === "G" || c === "g";
export const period = (z: number, boss: boolean) =>
  2500 - 140 * danger(z) - (boss ? 375 : 0);
export function node(w: World, z: number, id: number, now: number) {
  const t = sites[z][id];
  if (!t) throw Error("Unknown destination.");
  const { c } = t,
    r = w[keyFor(z, id)],
    boss = c === "G";
  const wait = Math.max(0, (r?.until ?? 0) - now);
  const hp = r && !r.until ? r.hp : health(z, c);
  const name = (c === "g" ? beasts[z] : boss ? bosses[z] : jobs[c]) ?? "";
  const phase = (now + id * 383) % period(z, boss);
  const patrol = hostile(c)
    ? Math.max(
        0,
        Math.min(1, (phase - 330) / 300, (period(z, boss) - phase - 640) / 300),
      )
    : 0;
  return {
    ...t,
    x: t.x + Math.round(19 * patrol * Math.sin(now * 0.002 + id)),
    wait,
    hp,
    name,
    phase,
    range: boss ? 62 : 43,
  };
}
export function blocked(
  w: World,
  z: number,
  x: number,
  y: number,
  now: number,
) {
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
    4194304 * (h.face + 64 * (h.air > now ? (lift > 8 ? 1 : 0) : 0))
  );
}
export function unpack(p: number) {
  return {
    x: p % 2048,
    y: (p >>> 11) % 2048,
    face: (p >>> 22) % 64,
    airborne: !!(p >>> 28),
  };
}
export type NodeState = { hp: number; until: number };
export type World = Record<string, NodeState>;
export const bag = () => ({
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
  runes: 0,
  sage: false,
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
export const reach = (h: Hero) => 51;
export const health = (z: number, c: string) =>
  c === "G" ? 10 + danger(z) * 6 : 2 + danger(z) * 3;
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
    case "B":
      return [upgrade("blade", "Blade"), upgrade("coat", "Armor")];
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
  function drop(boss = false) {
    const roll = (Math.floor(now / 137) + p * 37 + z * 11) % 100;
    const tier = boss
      ? Math.max(2, roll > 79 ? 3 : 2)
      : roll < (beacon(w) >= goal ? 8 : 3)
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
      check(now >= h.air, "Already airborne.");
      h.air = now + 560;
      h.jump = 1;
    }
    if (p < 64) advance(h, w, now, p);
  }
  if (z && now >= h.air && now - h.roll >= 360 && now - h.hitAt >= 800) {
    for (const t of sites[z]) {
      if (!hostile(t.c) || distance(t, h) > 90) continue;
      const n = node(w, z, t.id, now);
      if (n.wait || n.phase >= 320 || distance(n, h) > n.range) continue;
      h.hitAt = now;
      say(n.name + " hits!");
      hurt(d * 2 + (n.c === "G" ? 3 : 0));
      return;
    }
  }
  if (action === "move" || action === "jump") return;
  if (action === "strike") {
    check(p < 64 && now - h.attack >= 365, "Blade recovering.");
    h.face = p;
    h.attack = now;
    let best = Infinity,
      enemy = -1;
    for (const t of sites[z]) {
      if (!hostile(t.c) && t.c !== "b") continue;
      const n = node(w, z, t.id, now),
        dist = distance(n, h);
      if (n.wait || dist >= best || dist > 51) continue;
      if (
        dist > 10 &&
        Math.cos(angle(p) - Math.atan2(n.y - h.y, n.x - h.x)) < 0.35
      )
        continue;
      enemy = t.id;
      best = dist;
    }
    if (enemy < 0) {
      say("Your blade cuts the air.");
      return;
    }
    p = enemy;
  }
  const n = node(w, z, p, now),
    { c, hp, wait, name } = n;
  check(action === "strike" || near(h, n), "Move closer first.");
  check(action === "strike" || !hostile(c), "Use your weapon.");
  check(!wait, "Already gathered. Try again later.");
  if (action === "use" || action === "strike") {
    if (c === "b" || c === "s") {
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
      const damage = 3 + b.blade * 2;
      if (hp > damage) {
        w[keyFor(z, p)] = { hp: hp - damage, until: 0 };
        say(name + " · dealt " + damage + " damage.");
      } else {
        const boss = c === "G";
        remove(boss ? 120000 : 40000);
        h.kills++;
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
      say(places[h.z] + " · Dodge the red flash. Return by the blue gate.");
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
        if (k === "blade" || k === "coat" || k === "axe") {
          if (from[k] > to[k]) [from[k], to[k]] = [to[k], from[k]];
        } else {
          to[k] += from[k];
          from[k] = 0;
        }
      }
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
