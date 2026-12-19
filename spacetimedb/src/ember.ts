// Shared deterministic rules. The database supplies the clock, identity and both saved states.
export const places = ["Hearthwick", "Moss Vault", "Cinder Mine", "Star Crypt"];
export const maps = [
  [
    "#############",
    "#..1..2..3..#",
    "#T.........T#",
    "#...B...K...#",
    "#T.........T#",
    "#.H...A...M.#",
    "#...........#",
    "#...F...R...#",
    "#T.........T#",
    "#..T.....T..#",
    "#############",
  ],
  [
    "#############",
    "#.C..#..G..C#",
    "#.##.g.#.##.#",
    "#..g.#.#..g.#",
    "##.#...###..#",
    "#..###.o.#.C#",
    "#.o..#.##..##",
    "#..g...g..o.#",
    "#.##...####.#",
    "#.E....g...C#",
    "#############",
  ],
  [
    "#############",
    "#C..g.o#...E#",
    "#.###..#.##.#",
    "#.o.#.g..g..#",
    "###.#.#####.#",
    "#C.g....#..o#",
    "#.#####.#.###",
    "#..g..#...g.#",
    "#.##G.###.#.#",
    "#.o..C..g..C#",
    "#############",
  ],
  [
    "#############",
    "#C.g..G..g.C#",
    "#.##.###.##.#",
    "#..#..o..#..#",
    "##g#.###.#g##",
    "#.o.g.C.g.o.#",
    "#.##.###.##.#",
    "#.g...C...g.#",
    "###.##g.#.###",
    "#...g.E.g...#",
    "#############",
  ],
];
export const jobs: Record<string, string> = {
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
export const beasts = ["", "Mossling", "Cinder imp", "Wisp"];
export const bosses = ["", "Briar King", "Iron Maw", "Star Warden"];
export const width = 13;
export const at = (z: number, p: number) =>
  maps[z][Math.floor(p / width)]?.[p % width] ?? "#";
export const locate = (z: number, c: string) => maps[z].join("").indexOf(c);
export const near = (a: number, b: number) =>
  Math.abs((a % width) - (b % width)) +
    Math.abs(Math.floor(a / width) - Math.floor(b / width)) ===
  1;
export const sides = (p: number) => [p - 13, p + 1, p + 13, p - 1];
export type NodeState = { hp: number; until: number };
export type World = Record<string, NodeState>;
export const bag = () => ({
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
  look,
  z: 0,
  p: 68,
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
  note: "Welcome home! Tap a tree to gather timber or a gate to explore.",
});
export type Hero = ReturnType<typeof create>;
export const countSeals = (h: Hero) =>
  [1, 2, 4].filter((k) => h.seals & k).length;
export const maxHp = (h: Hero) => 20 + 4 * h.pack.coat + (h.champion ? 4 : 0);
export const health = (z: number, c: string) =>
  c === "G" ? 10 + z * 6 : 2 + z * 3;
export function node(w: World, z: number, p: number, now: number) {
  const c = at(z, p),
    r = w[z + "/" + p];
  const wait = Math.max(0, (r?.until ?? 0) - now);
  const hp = r && !r.until ? r.hp : health(z, c);
  const name = (c === "g" ? beasts[z] : c === "G" ? bosses[z] : jobs[c]) ?? "";
  return { c, wait, hp, name, walk: c === "." || !!wait };
}
// Walk to an open tile or stop next to an interaction. Re-evaluated after each server step.
export function path(w: World, h: Hero, to: number, now: number) {
  const queue = [[h.p]],
    seen = new Set([h.p]);
  const open = node(w, h.z, to, now).walk;
  for (let i = 0; i < queue.length; i++) {
    const trail = queue[i],
      p = trail[trail.length - 1];
    if (open ? p === to : near(p, to)) return trail.slice(1);
    for (const q of sides(p))
      if (!seen.has(q) && node(w, h.z, q, now).walk) {
        seen.add(q);
        queue.push([...trail, q]);
      }
  }
  return null;
}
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
  const b = h.pack,
    z = h.z;
  const { c, hp, wait, name, walk } = node(w, z, p, now);
  const check = (ok: boolean, msg: string) => {
    if (!ok) throw Error(msg);
  };
  const say = (s: string) => (h.note = s);
  const remove = (ms: number) => (w[z + "/" + p] = { until: now + ms, hp: 0 });
  const earn = (coins: number, renown: number) => {
    b.coins += coins;
    h.renown += renown;
  };
  function hurt(amount: number) {
    h.hp -= Math.max(1, amount - h.pack.coat);
    if (h.hp <= 0) {
      h.pack = bag();
      h.z = 0;
      h.p = 68;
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
      !z && near(h.p, locate(0, "H")) && p < 64 && p >= 0,
      "Visit home to change your look.",
    );
    h.look = p;
    say("New look saved.");
    return;
  }
  check(near(h.p, p), "Move closer first.");
  if (action === "step") {
    check(walk, "The path is blocked.");
    h.p = p;
    say(
      z
        ? "Tap a foe to attack or a chest to loot."
        : "Tap a townsperson to talk, or a gate to explore.",
    );
    if (z)
      for (const q of sides(p)) {
        const n = node(w, z, q, now);
        if (!n.wait && "gG".includes(n.c)) {
          say(n.name + " guards this tile.");
          hurt(z + 1);
          break;
        }
      }
    return;
  }
  check(!wait, "Already gathered. Try again later.");
  if (action === "use") {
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
      earn(3 * z, 6 * z);
      b.potions++;
      remove(90000);
      say("Treasure! +" + 3 * z + " coins · +1 tonic");
      return;
    }
    if (c === "g" || c === "G") {
      const damage = 3 + b.blade * 2;
      if (hp > damage) {
        w[z + "/" + p] = { hp: hp - damage, until: 0 };
        say(name + " · dealt " + damage + " damage.");
        hurt(z * 2 + (c === "G" ? 2 : 0));
      } else {
        const boss = c === "G";
        remove(boss ? 120000 : 40000);
        h.kills++;
        if (h.contract) h.bounty = Math.min(3, h.bounty + 1);
        earn(z * (boss ? 8 : 2), z * (boss ? 50 : 10));
        if (boss) {
          b.relics++;
          if (h.quest) h.seals |= 1 << (z - 1);
        } else b.ore++;
        say(
          name +
            " defeated! +" +
            (boss ? "1 relic" : "1 ore") +
            " · +" +
            z * (boss ? 50 : 10) +
            " renown",
        );
      }
      return;
    }
    if ("123".includes(c)) {
      h.z = Number(c);
      h.p = locate(h.z, "E") + (h.z === 2 ? -1 : 1);
      say(places[h.z] + " · Tap foes to strike. Return by the blue gate.");
      return;
    }
    if (c === "E") {
      h.p = 68;
      h.z = 0;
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
    case "rest":
      h.hp = maxHp(h);
      say("Rested at home.");
      break;
    case "store":
    case "take": {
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
