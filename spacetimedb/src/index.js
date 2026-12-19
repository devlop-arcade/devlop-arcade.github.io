import { schema, table, t, SenderError, ScheduleAt, } from "spacetimedb/server";
import { clientId, owner, worker } from "./config";
const profiles = table({}, { id: t.identity().primaryKey(), name: t.string() });
const sessions = table({}, {
    connection: t.connectionId().primaryKey(),
    id: t.identity().index(),
    game: t.string(),
    seen: t.u64(),
});
const devices = table({}, {
    endpoint: t.string().primaryKey(),
    id: t.identity().index(),
    auth: t.string(),
    p256dh: t.string(),
});
const jobs = table({}, {
    job: t.u64().primaryKey().autoInc(),
    endpoint: t.string(),
    created: t.u64(),
});
const ticks = table({}, { scheduledId: t.u64().primaryKey().autoInc(), scheduledAt: t.scheduleAt() });
const db = schema({ profiles, sessions, devices, jobs, ticks });
export default db;
function authenticate(ctx) {
    const jwt = ctx.senderAuth.jwt;
    if (!ctx.connectionId ||
        !jwt ||
        !clientId ||
        jwt.issuer !== "https://auth.spacetimedb.com/oidc" ||
        !jwt.audience.includes(clientId) ||
        Number(jwt.fullPayload.exp) * 1e6 <=
            Number(ctx.timestamp.microsSinceUnixEpoch) ||
        !jwt.fullPayload.exp)
        throw new SenderError("Sign in again");
    return ctx.connectionId;
}
export const heartbeat = db.reducer({ game: t.string() }, (ctx, { game }) => {
    const connection = authenticate(ctx);
    if (!["", "whack-a-mole"].includes(game))
        throw new SenderError("Unknown game");
    const row = {
        connection,
        id: ctx.sender,
        game,
        seen: ctx.timestamp.microsSinceUnixEpoch,
    };
    if (ctx.db.sessions.connection.find(connection))
        ctx.db.sessions.connection.update(row);
    else
        ctx.db.sessions.insert(row);
});
export const leave = db.clientDisconnected((ctx) => {
    if (ctx.connectionId)
        ctx.db.sessions.connection.delete(ctx.connectionId);
});
export const init = db.init((ctx) => {
    ctx.db.ticks.insert({
        scheduledId: 0n,
        scheduledAt: ScheduleAt.interval(15000000n),
    });
});
export const cleanup = db.reducer({ onSchedule: ticks }, { tick: ticks.rowType }, (ctx) => {
    if (!ctx.senderAuth.isInternal)
        throw new SenderError("Denied");
    const now = ctx.timestamp.microsSinceUnixEpoch;
    for (const s of ctx.db.sessions.iter())
        if (now - s.seen > 75000000n)
            ctx.db.sessions.delete(s);
    for (const j of ctx.db.jobs.iter())
        if (now - j.created > 300000000n)
            ctx.db.jobs.delete(j);
});
export const setName = db.reducer({ name: t.string() }, (ctx, { name }) => {
    authenticate(ctx);
    name = name.trim();
    if (!/^[\p{L}\p{N} _.-]{2,24}$/u.test(name))
        throw new SenderError("Use 2–24 letters, numbers, spaces, dots, dashes or underscores");
    const row = { id: ctx.sender, name };
    if (ctx.db.profiles.id.find(ctx.sender))
        ctx.db.profiles.id.update(row);
    else
        ctx.db.profiles.insert(row);
});
export const roster = db.view({ public: true }, t.array(t.object("Player", {
    name: t.string(),
    game: t.string(),
    me: t.bool(),
    canTest: t.bool(),
})), (ctx) => {
    if (![...ctx.db.sessions.id.filter(ctx.sender)].length)
        return [];
    const players = [];
    for (const p of ctx.db.profiles.iter()) {
        const tabs = [...ctx.db.sessions.id.filter(p.id)];
        if (!tabs.length)
            continue;
        const me = p.id.isEqual(ctx.sender);
        players.push({
            me,
            name: p.name,
            game: tabs.find((s) => s.game)?.game ?? "",
            canTest: me && ctx.sender.toHexString() === owner,
        });
    }
    return players;
});
export const device = db.reducer({
    endpoint: t.string(),
    auth: t.string(),
    p256dh: t.string(),
    enabled: t.bool(),
}, (ctx, { enabled, ...sub }) => {
    authenticate(ctx);
    const existing = ctx.db.devices.endpoint.find(sub.endpoint);
    if (existing && !existing.id.isEqual(ctx.sender))
        throw new SenderError("Device belongs to another account");
    if (!enabled) {
        if (existing)
            ctx.db.devices.delete(existing);
        for (const j of ctx.db.jobs.iter())
            if (j.endpoint === sub.endpoint)
                ctx.db.jobs.delete(j);
        return;
    }
    if (!/^https:\/\/(?:web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)\/[A-Za-z0-9_./%?=&:+~-]+$/.test(sub.endpoint) ||
        sub.endpoint.length > 2048 ||
        !/^[\w-]{22}$/.test(sub.auth) ||
        !/^[\w-]{87}$/.test(sub.p256dh))
        throw new SenderError("Unsupported subscription");
    const row = { ...sub, id: ctx.sender };
    if (existing)
        ctx.db.devices.endpoint.update(row);
    else {
        if ([...ctx.db.devices.id.filter(ctx.sender)].length >= 12)
            throw new SenderError("Device limit reached");
        ctx.db.devices.insert(row);
    }
});
export const testPush = db.reducer((ctx) => {
    authenticate(ctx);
    if (ctx.sender.toHexString() !== owner)
        throw new SenderError("Owner only");
    const targets = [...ctx.db.devices.id.filter(ctx.sender)];
    if (!targets.length)
        throw new SenderError("Enable notifications on a device first");
    if ([...ctx.db.jobs.iter()].length)
        throw new SenderError("Test pending");
    for (const d of targets)
        ctx.db.jobs.insert({
            job: 0n,
            endpoint: d.endpoint,
            created: ctx.timestamp.microsSinceUnixEpoch,
        });
});
export const outbox = db.view({ public: true }, t.array(t.object("Delivery", {
    job: t.u64(),
    endpoint: t.string(),
    auth: t.string(),
    p256dh: t.string(),
})), (ctx) => {
    if (ctx.sender.toHexString() !== worker)
        return [];
    return [...ctx.db.jobs.iter()].flatMap((j) => {
        const d = ctx.db.devices.endpoint.find(j.endpoint);
        return d && d.id.toHexString() === owner
            ? [{ job: j.job, endpoint: d.endpoint, auth: d.auth, p256dh: d.p256dh }]
            : [];
    });
});
export const finish = db.reducer({ job: t.u64(), expired: t.bool() }, (ctx, { job, expired }) => {
    if (ctx.sender.toHexString() !== worker)
        throw new SenderError("Denied");
    const j = ctx.db.jobs.job.find(job);
    if (j && expired)
        ctx.db.devices.endpoint.delete(j.endpoint);
    ctx.db.jobs.job.delete(job);
});
