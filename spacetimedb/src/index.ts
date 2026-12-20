import { emptyRoom, fight } from "./smack.js";
import {
  act,
  create,
  near,
  maxHp,
  restore,
  visible,
  consign,
  settle,
  type Hero,
  type World,
} from "./ember";
import {
  schema,
  table,
  t,
  SenderError,
  ScheduleAt,
  type ReducerCtx,
} from "spacetimedb/server";
import { clientId, worker } from "./config";
import catalog from "../../games.json";
const allowed = new Set(
  catalog.games.filter((g) => g.enabled).map((g) => g.id),
);
const family = table(
  {},
  {
    slot: t.u32().primaryKey().autoInc(),
    owner: t.identity().index(),
    name: t.string(),
  },
);
const selections = table(
  {},
  { connection: t.connectionId().primaryKey(), slot: t.u32() },
);
const progress = table(
  {},
  {
    key: t.string().primaryKey(),
    owner: t.identity().index(),
    slot: t.u32(),
    game: t.string(),
    best: t.u32(),
    badges: t.array(t.string()),
  },
);
const seats = table(
  {},
  {
    id: t.u32().primaryKey().autoInc(),
    connection: t.connectionId().unique(),
    host: t.u32().index(),
  },
);
const signals = table(
  {},
  {
    seat: t.u32().primaryKey(),
    room: t.u32(),
    values: t.array(t.u32()),
    sent: t.u64(),
  },
);
const profiles = table({}, { id: t.identity().primaryKey(), name: t.string() });
const sessions = table(
  {},
  {
    connection: t.connectionId().primaryKey(),
    id: t.identity().index(),
    game: t.string(),
    seen: t.u64(),
  },
);
const devices = table(
  {},
  {
    endpoint: t.string().primaryKey(),
    id: t.identity().index(),
    auth: t.string(),
    p256dh: t.string(),
  },
);
const jobs = table(
  {},
  {
    job: t.u64().primaryKey().autoInc(),
    endpoint: t.string(),
    created: t.u64(),
  },
);
const ticks = table(
  {},
  { scheduledId: t.u64().primaryKey().autoInc(), scheduledAt: t.scheduleAt() },
);
const adventurers = table(
  {},
  {
    key: t.string().primaryKey(),
    owner: t.identity().index(),
    slot: t.u32(),
    data: t.string(),
    updated: t.u64(),
    wave: t.u64(),
  },
);
const emberLots = table(
  {},
  { id: t.u32().primaryKey(), key: t.string().unique() },
);
const realms = table({}, { id: t.u32().primaryKey(), data: t.string() });
// Only small lobby metadata needs to reach Friends. Board updates stay in frames.
const fruitRooms = table(
  { public: true },
  { room: t.u32().primaryKey(), capacity: t.u32() },
);
const smackRooms = table(
  { public: true },
  { room: t.u32().primaryKey(), lobby: t.string() },
);
const smackVideo = table(
  { public: true },
  { room: t.u32().primaryKey(), frame: t.string() },
);
const smackSim = table({}, { room: t.u32().primaryKey(), state: t.string() });
const db = schema(
  {
    profiles,
    emberLots,
    fruitRooms,
    smackRooms,
    smackVideo,
    smackSim,
    adventurers,
    realms,
    family,
    selections,
    sessions,
    devices,
    jobs,
    ticks,
    progress,
    seats,
    signals,
  },
  { env: { ARCADE_OWNER: t.option(t.string()) } },
);
export default db;
type Context = ReducerCtx<typeof db.schemaType>;
const presenceLifetime = 75_000_000n;
function authenticate(ctx: Context) {
  const jwt = ctx.senderAuth.jwt;
  if (
    !ctx.connectionId ||
    !jwt ||
    !clientId ||
    jwt.issuer !== "https://auth.spacetimedb.com/oidc" ||
    !jwt.audience.includes(clientId) ||
    typeof jwt.fullPayload.exp !== "number" ||
    !Number.isSafeInteger(jwt.fullPayload.exp) ||
    jwt.fullPayload.exp <= 0
  )
    throw new SenderError("Sign in again");

  // The browser SDK exchanges the ID token for a 60s WebSocket ticket.
  // Only a fresh ticket can start a session. After that, only the same
  // authenticated, continuously active connection can extend its session.
  const now = ctx.timestamp.microsSinceUnixEpoch;
  if (BigInt(jwt.fullPayload.exp) * 1_000_000n <= now) {
    const session = ctx.db.sessions.connection.find(ctx.connectionId);
    if (
      !session?.id.isEqual(ctx.sender) ||
      now - session.seen > presenceLifetime
    )
      throw new SenderError("Reconnect to continue");
  }
  return ctx.connectionId;
}
function requireProfile(ctx: Context, slot: number) {
  const row = ctx.db.family.slot.find(slot);
  if (!row?.owner.isEqual(ctx.sender)) throw new SenderError("Unknown profile");
  return row;
}
function visit(ctx: Context, game: string, slot: number) {
  const connection = authenticate(ctx);
  if (game && !allowed.has(game)) throw new SenderError("Unknown game");
  if (slot) requireProfile(ctx, slot);
  const previous = ctx.db.selections.connection.find(connection);
  const session = ctx.db.sessions.connection.find(connection);
  if (session?.game !== game || (previous?.slot ?? 0) !== slot)
    exitSeat(ctx, connection);
  if (game && !ctx.db.seats.connection.find(connection))
    ctx.db.seats.insert({ id: 0, connection, host: 0 });
  if ((previous?.slot ?? 0) !== slot) {
    if (previous) ctx.db.selections.delete(previous);
    if (slot) ctx.db.selections.insert({ connection, slot });
  }
  const row = {
    connection,
    id: ctx.sender,
    game,
    seen: ctx.timestamp.microsSinceUnixEpoch,
  };
  if (ctx.db.sessions.connection.find(connection))
    ctx.db.sessions.connection.update(row);
  else ctx.db.sessions.insert(row);
}
// Preserve existing clients during a rolling Pages update.
export const heartbeat = db.reducer({ game: t.string() }, (ctx, { game }) =>
  visit(ctx, game, 0),
);
export const playAs = db.reducer(
  { game: t.string(), slot: t.u32() },
  (ctx, { game, slot }) => visit(ctx, game, slot),
);

export const leave = db.clientDisconnected((ctx) => {
  if (ctx.connectionId) {
    exitSeat(ctx, ctx.connectionId);
    ctx.db.sessions.connection.delete(ctx.connectionId);
    ctx.db.selections.connection.delete(ctx.connectionId);
  }
});
export const init = db.init((ctx) => {
  ctx.db.ticks.insert({
    scheduledId: 0n,
    scheduledAt: ScheduleAt.interval(15_000_000n),
  });
});
export const cleanup = db.reducer(
  { onSchedule: ticks },
  { tick: ticks.rowType },
  (ctx) => {
    if (!ctx.senderAuth.isInternal) throw new SenderError("Denied");
    const now = ctx.timestamp.microsSinceUnixEpoch;
    for (const s of ctx.db.sessions.iter())
      if (now - s.seen > presenceLifetime) {
        exitSeat(ctx, s.connection);
        ctx.db.sessions.delete(s);
        ctx.db.selections.connection.delete(s.connection);
      }
    for (const j of ctx.db.jobs.iter())
      if (now - j.created > 300_000_000n) ctx.db.jobs.delete(j);
  },
);
function validName(ctx: Context, name: string, slot?: number) {
  name = name.trim();
  if (!/^[\p{L}\p{N} _.-]{2,24}$/u.test(name))
    throw new SenderError(
      "Use 2–24 letters, numbers, spaces, dots, dashes or underscores",
    );
  const existing = [...ctx.db.family.owner.filter(ctx.sender)];
  const same = (other: string) => other.toLowerCase() === name.toLowerCase();
  const primary = ctx.db.profiles.id.find(ctx.sender);
  if (
    (slot !== 0 && primary && same(primary.name)) ||
    existing.some((p) => p.slot !== slot && same(p.name))
  )
    throw new SenderError("Choose a different name for each profile");
  return name;
}
export const addProfile = db.reducer({ name: t.string() }, (ctx, { name }) => {
  authenticate(ctx);
  if (!ctx.db.profiles.id.find(ctx.sender))
    throw new SenderError("Choose your main name first");
  if ([...ctx.db.family.owner.filter(ctx.sender)].length >= 12)
    throw new SenderError("Up to 12 extra profiles per login");
  ctx.db.family.insert({
    slot: 0,
    owner: ctx.sender,
    name: validName(ctx, name),
  });
});
export const renameProfile = db.reducer(
  { slot: t.u32(), name: t.string() },
  (ctx, { slot, name }) => {
    authenticate(ctx);
    const profile = requireProfile(ctx, slot);
    ctx.db.family.slot.update({ ...profile, name: validName(ctx, name, slot) });
  },
);
export const myProfiles = db.view(
  { public: true },
  t.array(
    t.object("MyProfile", {
      slot: t.u32(),
      name: t.string(),
      canTest: t.bool(),
    }),
  ),
  (ctx) => {
    if (![...ctx.db.sessions.id.filter(ctx.sender)].length) return [];
    const primary = ctx.db.profiles.id.find(ctx.sender);
    if (!primary) return [];
    return [
      {
        slot: 0,
        name: primary.name,
        canTest: ctx.sender.toHexString() === ctx.env.ARCADE_OWNER,
      },
      ...[...ctx.db.family.owner.filter(ctx.sender)].map(({ slot, name }) => ({
        slot,
        name,
        canTest: false,
      })),
    ];
  },
);
export const setName = db.reducer({ name: t.string() }, (ctx, { name }) => {
  authenticate(ctx);
  const row = { id: ctx.sender, name: validName(ctx, name, 0) };
  if (ctx.db.profiles.id.find(ctx.sender)) ctx.db.profiles.id.update(row);
  else ctx.db.profiles.insert(row);
});
export const roster = db.view(
  { public: true },
  t.array(
    t.object("Player", {
      name: t.string(),
      game: t.string(),
      me: t.bool(),
      canTest: t.bool(),
    }),
  ),
  (ctx) => {
    if (![...ctx.db.sessions.id.filter(ctx.sender)].length) return [];
    const players = [];
    for (const p of ctx.db.profiles.iter()) {
      const active = new Map<number, string>();
      for (const tab of ctx.db.sessions.id.filter(p.id)) {
        const slot =
          ctx.db.selections.connection.find(tab.connection)?.slot ?? 0;
        active.set(slot, tab.game || active.get(slot) || "");
      }
      const me = p.id.isEqual(ctx.sender);
      for (const [slot, game] of active) {
        const profile = slot ? ctx.db.family.slot.find(slot) : p;
        if (profile)
          players.push({
            me,
            name: profile.name,
            game,
            canTest:
              me && !slot && ctx.sender.toHexString() === ctx.env.ARCADE_OWNER,
          });
      }
    }
    return players;
  },
);
export const device = db.reducer(
  {
    endpoint: t.string(),
    auth: t.string(),
    p256dh: t.string(),
    enabled: t.bool(),
  },
  (ctx, { enabled, ...sub }) => {
    authenticate(ctx);
    const existing = ctx.db.devices.endpoint.find(sub.endpoint);
    if (existing && !existing.id.isEqual(ctx.sender))
      throw new SenderError("Device belongs to another account");
    if (!enabled) {
      if (existing) ctx.db.devices.delete(existing);
      for (const j of ctx.db.jobs.iter())
        if (j.endpoint === sub.endpoint) ctx.db.jobs.delete(j);
      return;
    }
    if (
      !/^https:\/\/(?:web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)\/[A-Za-z0-9_./%?=&:+~-]+$/.test(
        sub.endpoint,
      ) ||
      sub.endpoint.length > 2048 ||
      !/^[\w-]{22}$/.test(sub.auth) ||
      !/^[\w-]{87}$/.test(sub.p256dh)
    )
      throw new SenderError("Unsupported subscription");
    const row = { ...sub, id: ctx.sender };
    if (existing) ctx.db.devices.endpoint.update(row);
    else {
      if ([...ctx.db.devices.id.filter(ctx.sender)].length >= 12)
        throw new SenderError("Device limit reached");
      ctx.db.devices.insert(row);
    }
  },
);
export const testPush = db.reducer((ctx) => {
  authenticate(ctx);
  if (
    ctx.sender.toHexString() !== ctx.env.ARCADE_OWNER ||
    ctx.db.selections.connection.find(ctx.connectionId!)
  )
    throw new SenderError("Owner only");
  const targets = [...ctx.db.devices.id.filter(ctx.sender)];
  if (!targets.length)
    throw new SenderError("Enable notifications on a device first");
  if ([...ctx.db.jobs.iter()].length) throw new SenderError("Test pending");
  for (const d of targets)
    ctx.db.jobs.insert({
      job: 0n,
      endpoint: d.endpoint,
      created: ctx.timestamp.microsSinceUnixEpoch,
    });
});
export const outbox = db.view(
  { public: true },
  t.array(
    t.object("Delivery", {
      job: t.u64(),
      endpoint: t.string(),
      auth: t.string(),
      p256dh: t.string(),
    }),
  ),
  (ctx) => {
    if (ctx.sender.toHexString() !== worker) return [];
    return [...ctx.db.jobs.iter()].flatMap((j) => {
      const d = ctx.db.devices.endpoint.find(j.endpoint);
      return d && d.id.toHexString() === ctx.env.ARCADE_OWNER
        ? [{ job: j.job, endpoint: d.endpoint, auth: d.auth, p256dh: d.p256dh }]
        : [];
    });
  },
);
export const finish = db.reducer(
  { job: t.u64(), expired: t.bool() },
  (ctx, { job, expired }) => {
    if (ctx.sender.toHexString() !== worker) throw new SenderError("Denied");
    const j = ctx.db.jobs.job.find(job);
    if (j && expired) ctx.db.devices.endpoint.delete(j.endpoint);
    ctx.db.jobs.job.delete(job);
  },
);

function current(ctx: Context, slot: number) {
  const connection = authenticate(ctx);
  const session = ctx.db.sessions.connection.find(connection);
  const selected = ctx.db.selections.connection.find(connection)?.slot ?? 0;
  if (!session || selected !== slot || !ctx.db.profiles.id.find(ctx.sender))
    throw new SenderError("Select your profile first");
  if (slot) requireProfile(ctx, slot);
  return session;
}
export const recordProgress = db.reducer(
  { game: t.string(), slot: t.u32(), points: t.u32(), badge: t.string() },
  (ctx, { game, slot, points, badge }) => {
    const session = current(ctx, slot);
    const spec = catalog.games.find((g) => g.id === game && g.enabled);
    if (
      game === "emberdeep" ||
      game === "smack-town" ||
      !spec ||
      session.game !== game ||
      points > spec.maxScore
    )
      throw new SenderError("Invalid game or score");
    if (badge && !/^[a-z0-9-]{1,48}$/.test(badge))
      throw new SenderError("Invalid achievement");
    const key = ctx.sender.toHexString() + "/" + slot + "/" + game;
    const prior = ctx.db.progress.key.find(key);
    const badges = prior?.badges ?? [];
    if (badge && !badges.includes(badge)) badges.push(badge);
    if (badges.length > 64) throw new SenderError("Too many achievements");
    const value = {
      key,
      owner: ctx.sender,
      slot,
      game,
      badges,
      best: Math.max(points, prior?.best ?? 0),
    };
    if (prior) ctx.db.progress.key.update(value);
    else ctx.db.progress.insert(value);
  },
);
export const myProgress = db.view(
  { public: true },
  t.array(
    t.object("PersonalBest", {
      game: t.string(),
      slot: t.u32(),
      best: t.u32(),
      badges: t.array(t.string()),
    }),
  ),
  (ctx) => {
    if (![...ctx.db.sessions.id.filter(ctx.sender)].length) return [];
    return [...ctx.db.progress.owner.filter(ctx.sender)].map(
      ({ game, slot, best, badges }) => ({ game, slot, best, badges }),
    );
  },
);
export const leaderboard = db.anonymousView(
  { public: true },
  t.array(
    t.object("Standing", {
      game: t.string(),
      rank: t.u32(),
      name: t.string(),
      score: t.u32(),
    }),
  ),
  (ctx) => {
    const entries: { game: string; name: string; score: number }[] = [];
    for (const r of ctx.db.progress.iter()) {
      if (!r.best || !allowed.has(r.game)) continue;
      const name = r.slot
        ? ctx.db.family.slot.find(r.slot)?.name
        : ctx.db.profiles.id.find(r.owner)?.name;
      if (name) entries.push({ name, game: r.game, score: r.best });
    }
    return [...allowed].flatMap((game) =>
      entries
        .filter((e) => e.game === game)
        .sort(
          (a, b) =>
            b.score - a.score ||
            (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
        )
        .slice(0, 10)
        .map((row, i) => ({ ...row, rank: i + 1 })),
    );
  },
);

function exitSeat(
  ctx: Context,
  connection: NonNullable<Context["connectionId"]>,
) {
  const current = ctx.db.seats.connection.find(connection);
  if (!current) return;
  function drop(seat: NonNullable<typeof current>) {
    ctx.db.signals.seat.delete(seat.id);
    ctx.db.seats.delete(seat);
  }
  if (!current.host) {
    ctx.db.fruitRooms.room.delete(current.id);
    ctx.db.smackRooms.room.delete(current.id);
    ctx.db.smackVideo.room.delete(current.id);
    ctx.db.smackSim.room.delete(current.id);
  } else if (ctx.db.smackRooms.room.find(current.host)) {
    // A disconnect forfeits a seat but can never award a kill.
    updateArena(ctx, current.host, current.id, "", "leave", {});
  }
  if (!current.host)
    for (const seat of [...ctx.db.seats.host.filter(current.id)]) drop(seat);
  drop(current);
}
export const joinMatch = db.reducer(
  { room: t.u32(), slot: t.u32() },
  (ctx, { room, slot }) => {
    const player = current(ctx, slot);
    const host = ctx.db.seats.id.find(room);
    if (!host || host.host || !room) throw new SenderError("Match ended");
    const leader = ctx.db.sessions.connection.find(host.connection);
    if (!leader || leader.game !== player.game)
      throw new SenderError("Wrong game");
    const spec = catalog.games.find((g) => g.id === player.game && g.enabled);
    if (player.game === "smack-town" && !ctx.db.smackRooms.room.find(room))
      throw new SenderError("No open lobby");
    if (player.game === "emberdeep")
      throw new SenderError("Enter the shared world directly");
    if (!spec || spec.maxPlayers < 2)
      throw new SenderError("Single-player game");
    const participants = [host, ...ctx.db.seats.host.filter(room)];
    for (const seat of participants) {
      if (seat.connection.isEqual(player.connection) && seat.host === room)
        return;
      if (
        ctx.db.sessions.connection
          .find(seat.connection)
          ?.id.isEqual(ctx.sender) &&
        (ctx.db.selections.connection.find(seat.connection)?.slot ?? 0) === slot
      )
        throw new SenderError("Already playing");
    }
    const limit =
      player.game === "fruit-wars"
        ? Math.min(
            spec.maxPlayers,
            ctx.db.fruitRooms.room.find(room)?.capacity ?? 0,
          )
        : spec.maxPlayers;
    if (participants.length >= limit) throw new SenderError("Match full");
    exitSeat(ctx, player.connection);
    ctx.db.seats.insert({ id: 0, host: room, connection: player.connection });
  },
);
export const sendFrame = db.reducer(
  { slot: t.u32(), values: t.array(t.u32()) },
  (ctx, { slot, values }) => {
    const session = current(ctx, slot);
    const seat = ctx.db.seats.connection.find(session.connection);
    if (
      !seat ||
      !session.game ||
      session.game === "emberdeep" ||
      session.game === "smack-town" ||
      values.length > 64
    )
      throw new SenderError("Invalid game frame");
    const prior = ctx.db.signals.seat.find(seat.id);
    const now = ctx.timestamp.microsSinceUnixEpoch;
    if (prior && now - prior.sent < 50000n) return;
    const data = {
      seat: seat.id,
      room: seat.host || seat.id,
      values,
      sent: now,
    };
    if (session.game === "fruit-wars" && !seat.host) {
      // Public frame v2 starts with FW2 and the current seat limit.
      const capacity = values[0] === 0x465732 ? values[1] : 0;
      if (capacity >= 1 && capacity <= 8) {
        const current = ctx.db.fruitRooms.room.find(seat.id);
        const meta = { room: seat.id, capacity };
        if (!current) ctx.db.fruitRooms.insert(meta);
        else if (current.capacity !== capacity)
          ctx.db.fruitRooms.room.update(meta);
      } else ctx.db.fruitRooms.room.delete(seat.id);
    }
    if (prior) ctx.db.signals.seat.update(data);
    else ctx.db.signals.insert(data);
  },
);
export const frames = db.anonymousView(
  { public: true },
  t.array(
    t.object("GameFrame", {
      room: t.u32(),
      seat: t.u32(),
      values: t.array(t.u32()),
    }),
  ),
  (ctx) =>
    [...ctx.db.signals.iter()].map(({ room, seat, values }) => ({
      room,
      seat,
      values,
    })),
);
export const activity = db.view(
  { public: true },
  t.array(
    t.object("LivePlayer", {
      name: t.string(),
      game: t.string(),
      room: t.u32(),
      seat: t.u32(),
      mine: t.bool(),
      mySlot: t.u32(),
    }),
  ),
  (ctx) => {
    const players = [];
    for (const profile of ctx.db.profiles.iter()) {
      const mine = profile.id.isEqual(ctx.sender);
      const grouped = new Map<number, boolean>();
      for (const tab of ctx.db.sessions.id.filter(profile.id)) {
        const slot =
          ctx.db.selections.connection.find(tab.connection)?.slot ?? 0;
        const seat = ctx.db.seats.connection.find(tab.connection);
        if (!seat) {
          if (!grouped.has(slot)) grouped.set(slot, false);
          continue;
        }
        const name = slot ? ctx.db.family.slot.find(slot)?.name : profile.name;
        if (!name) continue;
        grouped.set(slot, true);
        players.push({
          name,
          game: tab.game,
          room: seat.host || seat.id,
          seat: seat.id,
          mine,
          mySlot: mine ? slot : 0,
        });
      }
      for (const [slot, playing] of grouped) {
        if (playing) continue;
        const name = slot ? ctx.db.family.slot.find(slot)?.name : profile.name;
        if (name)
          players.push({
            name,
            game: "",
            room: 0,
            seat: 0,
            mine,
            mySlot: mine ? slot : 0,
          });
      }
    }
    return players;
  },
);

// One persistent world, independent of match hosts. Only the server owns inventory and renown.
export const venture = db.reducer(
  { slot: t.u32(), action: t.string(), target: t.u32() },
  (ctx, { slot, action, target }) => {
    const s = current(ctx, slot),
      game = "emberdeep";
    if (
      s.game !== game ||
      !allowed.has(game) ||
      action.length > 12 ||
      (action !== "aid" && target > 4095)
    )
      throw new SenderError("Enter Emberdeep first.");
    const key = ctx.sender.toHexString() + "/" + slot + "/" + game;
    const old = ctx.db.adventurers.key.find(key);
    const updated = ctx.timestamp.microsSinceUnixEpoch;
    if (old && updated - old.updated < 90000n)
      throw new SenderError("Wait a moment.");
    if (action === "create") {
      if (old || target >= 64) throw new SenderError("Invalid character.");
      ctx.db.adventurers.insert({
        key,
        owner: ctx.sender,
        slot,
        data: JSON.stringify(create(target)),
        updated,
        wave: 0n,
      });
      return;
    }
    if (!old) throw new SenderError("Create your character.");
    const realm = ctx.db.realms.id.find(1);
    const w: World = JSON.parse(realm?.data ?? "{}"),
      h: Hero = restore(JSON.parse(old.data));
    const previous = h.renown;
    // Only an item and its fixed price enter the public world. The owner stays private.
    if (action === "list" || action === "purchase" || action === "withdraw") {
      try {
        if (action === "list") {
          let id = 1;
          while (id <= 99 && ctx.db.emberLots.id.find(id)) id++;
          if (id > 99) throw Error("The market is full today.");
          consign(h, w, id, target);
          ctx.db.emberLots.insert({ id, key });
        } else {
          const id = Math.floor(target / 32),
            item = target % 32;
          const lot = ctx.db.emberLots.id.find(id);
          if (!lot || (lot.key === key) !== (action === "withdraw"))
            throw Error("Listing unavailable.");
          const vendor = ctx.db.adventurers.key.find(lot.key);
          if (!vendor) throw Error("Seller unavailable.");
          const seller =
            vendor.key === key ? h : restore(JSON.parse(vendor.data));
          settle(h, seller, w, id, item);
          if (seller !== h)
            ctx.db.adventurers.key.update({
              ...vendor,
              data: JSON.stringify(seller),
            });
          ctx.db.emberLots.id.delete(id);
        }
      } catch (error) {
        throw new SenderError(
          error instanceof Error ? error.message : "Market closed.",
        );
      }
    } else if (action === "aid") {
      const seat = ctx.db.seats.id.find(target);
      const peer = seat && ctx.db.sessions.connection.find(seat.connection);
      if (!peer || peer.game !== game)
        throw new SenderError("Player has left.");
      const otherSlot =
        ctx.db.selections.connection.find(peer.connection)?.slot ?? 0;
      const recipient = ctx.db.adventurers.key.find(
        peer.id.toHexString() + "/" + otherSlot + "/" + game,
      );
      if (!recipient || recipient.key === key)
        throw new SenderError("Select another player.");
      const ally: Hero = restore(JSON.parse(recipient.data));
      if (ally.z !== h.z || !near(ally, h))
        throw new SenderError("Stand beside your ally.");
      if (!h.pack.potions || ally.hp >= maxHp(ally))
        throw new SenderError("You need a tonic and an injured ally.");
      h.pack.potions--;
      ally.hp = Math.min(maxHp(ally), ally.hp + 12);
      h.note = "You healed a nearby adventurer.";
      ally.note = "An adventurer healed you with a tonic.";
      ctx.db.adventurers.key.update({
        ...recipient,
        data: JSON.stringify(ally),
      });
    } else
      try {
        act(h, w, Number(updated / 1000n), action, target);
      } catch (e) {
        throw new SenderError(e instanceof Error ? e.message : "Invalid move");
      }
    ctx.db.adventurers.key.update({
      ...old,
      data: JSON.stringify(h),
      updated,
      wave: action === "wave" ? updated : old.wave,
    });
    const data = JSON.stringify(w);
    if (realm) {
      if (realm.data !== data) ctx.db.realms.id.update({ id: 1, data });
    } else if (data !== "{}") ctx.db.realms.insert({ id: 1, data });
    if (h.renown !== previous) {
      const prior = ctx.db.progress.key.find(key);
      const row = {
        key,
        game,
        owner: ctx.sender,
        slot,
        best: h.renown,
        badges: prior?.badges ?? [],
      };
      if (prior) ctx.db.progress.key.update(row);
      else ctx.db.progress.insert(row);
    }
  },
);
export const myHeroes = db.view(
  { public: true },
  t.array(t.object("PrivateHero", { slot: t.u32(), data: t.string() })),
  (ctx) =>
    [...ctx.db.adventurers.owner.filter(ctx.sender)].map(({ slot, data }) => ({
      slot,
      data,
    })),
);
export const realmState = db.anonymousView(
  { public: true },
  t.array(t.object("DungeonState", { data: t.string() })),
  (ctx) => [...ctx.db.realms.iter()].map(({ data }) => ({ data })),
);
export const explorers = db.view(
  { public: true },
  t.array(
    t.object("Explorer", {
      seat: t.u32(),
      p: t.u32(),
      z: t.u32(),
      look: t.u32(),
      hp: t.u32(),
      coat: t.u32(),
      blade: t.u32(),
      champion: t.bool(),
      wave: t.u64(),
      mine: t.bool(),
      mySlot: t.u32(),
      name: t.string(),
    }),
  ),
  (ctx) => {
    const result = [];
    for (const tab of ctx.db.sessions.iter()) {
      if (tab.game !== "emberdeep") continue;
      const seat = ctx.db.seats.connection.find(tab.connection);
      if (!seat) continue;
      const slot = ctx.db.selections.connection.find(tab.connection)?.slot ?? 0;
      const hero = ctx.db.adventurers.key.find(
        tab.id.toHexString() + "/" + slot + "/emberdeep",
      );
      if (!hero) continue;
      const h: Hero = restore(JSON.parse(hero.data)),
        mine = tab.id.isEqual(ctx.sender);
      const name = slot
        ? ctx.db.family.slot.find(slot)?.name
        : ctx.db.profiles.id.find(tab.id)?.name;
      if (name)
        result.push({
          seat: seat.id,
          p: visible(h, Number(hero.updated / 1000n)),
          z: h.z,
          look: h.look,
          hp: h.hp,
          coat: h.pack.coat,
          blade: h.pack.blade,
          champion: h.champion,
          wave: hero.wave,
          mine,
          mySlot: mine ? slot : 0,
          name,
        });
    }
    return result;
  },
);

function updateArena(
  ctx: Context,
  room: number,
  seat: number,
  name: string,
  op: string,
  data: unknown,
) {
  const lobby = ctx.db.smackRooms.room.find(room);
  if (!lobby && (op !== "enter" || room !== seat))
    throw new SenderError("Lobby closed");
  const record = lobby ? JSON.parse(lobby.lobby) : emptyRoom("p" + seat);
  const state = ctx.db.smackSim.room.find(room);
  const output = fight(
    record,
    state?.state || "",
    "p" + seat,
    name,
    op,
    data,
    Number(ctx.timestamp.microsSinceUnixEpoch),
  );
  if (!output) return;
  if (output.changed) {
    const row = { room, lobby: JSON.stringify(record) };
    if (lobby) ctx.db.smackRooms.room.update(row);
    else ctx.db.smackRooms.insert(row);
  }
  if (output.stored) {
    const row = { room, state: output.stored };
    if (state) ctx.db.smackSim.room.update(row);
    else ctx.db.smackSim.insert(row);
  }
  if (output.frame) {
    const row = { room, frame: output.frame };
    if (ctx.db.smackVideo.room.find(room)) ctx.db.smackVideo.room.update(row);
    else ctx.db.smackVideo.insert(row);
  }
  function participant(fid: string) {
    const seat = ctx.db.seats.id.find(Number(fid.slice(1)));
    if (!seat || (seat.host || seat.id) !== room) return;
    const session = ctx.db.sessions.connection.find(seat.connection);
    if (!session || session.game !== "smack-town") return;
    return {
      owner: session.id,
      slot: ctx.db.selections.connection.find(seat.connection)?.slot ?? 0,
    };
  }
  for (const [killer, defeated] of output.kills) {
    const a = participant(killer),
      v = participant(defeated);
    if (!a || !v || (a.owner.isEqual(v.owner) && a.slot === v.slot)) continue;
    const game = "smack-town",
      key = a.owner.toHexString() + "/" + a.slot + "/" + game;
    const old = ctx.db.progress.key.find(key);
    if (old)
      ctx.db.progress.key.update({
        ...old,
        best: Math.min(4294967295, old.best + 1),
      });
    else ctx.db.progress.insert({ key, ...a, game, best: 1, badges: [] });
  }
}
export const smack = db.reducer(
  { slot: t.u32(), op: t.string(), body: t.string() },
  (ctx, { slot, op, body }) => {
    const session = current(ctx, slot),
      seat = ctx.db.seats.connection.find(session.connection);
    if (
      !seat ||
      session.game !== "smack-town" ||
      body.length > (op === "input" ? 900 : 5500) ||
      op.length > 10
    )
      throw new SenderError("Invalid arena request");
    if (op === "leave") {
      exitSeat(ctx, session.connection);
      visit(ctx, "smack-town", slot);
      return;
    }
    const name = slot
      ? requireProfile(ctx, slot).name
      : ctx.db.profiles.id.find(ctx.sender)!.name;
    try {
      updateArena(
        ctx,
        seat.host || seat.id,
        seat.id,
        name,
        op,
        JSON.parse(body),
      );
    } catch (e) {
      throw new SenderError(e instanceof Error ? e.message : "Invalid command");
    }
  },
);

export const mySmackSeats = db.view(
  { public: true },
  t.array(
    t.object("SmackSeat", {
      connection: t.connectionId(),
      seat: t.u32(),
      room: t.u32(),
    }),
  ),
  (ctx) => {
    const rows = [];
    for (const tab of ctx.db.sessions.id.filter(ctx.sender)) {
      if (tab.game !== "smack-town") continue;
      const seat = ctx.db.seats.connection.find(tab.connection);
      if (seat)
        rows.push({
          connection: tab.connection,
          seat: seat.id,
          room: seat.host || seat.id,
        });
    }
    return rows;
  },
);
