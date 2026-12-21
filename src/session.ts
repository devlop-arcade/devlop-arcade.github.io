import { auth, expiresInMs, renewLogin, withLoginLock } from "./login";
import { DbConnection, tables } from "./bindings";
import games from "virtual:games";
import type {
  Player,
  MyProfile,
  Standing,
  GameFrame,
  LivePlayer,
} from "./bindings/types";
export { auth };
const { VITE_CLIENT_ID, VITE_DB_URI, VITE_DB_NAME } = import.meta.env;
export let db: DbConnection | undefined,
  players: Player[] = [],
  signed = false,
  problem = "",
  ready = false;
export let profiles: MyProfile[] = [],
  slot = 0,
  standings: Standing[] = [],
  boardReady = false;
export let activity: LivePlayer[] = [],
  frames: GameFrame[] = [];
const path = location.pathname;
const activeGame = games.find((g) => g.path === path);
const intent = activeGame && location.hash.match(/^#(watch|join)\/(\d{1,10})$/);
export const watching = intent?.[1] === "watch";
export const joining = intent?.[1] === "join";
const requested = Number(intent?.[2]) || 0;
const game = activeGame?.version && !watching ? activeGame.id : "";
let loginKey = "",
  report = () => {},
  joinFailure = "";
export const me = () => profiles.find((p) => p.slot === slot);
export const progressScope = () => (loginKey ? loginKey + ":" + slot : "guest");
export const progress = {
  read: () =>
    db &&
    [...db.db.myProgress.iter()].find(
      (p) => p.slot === slot && p.game === game,
    ),
  record: (points: number, badge: string) => {
    if (!game || !ready || !me() || !db || joinFailure) return;
    const connection = db;
    monitor(db.reducers.recordProgress({ slot, game, points, badge })).catch(
      () => {
        if (db !== connection) return;
        problem = "Saved on this device. Online score could not sync.";
        report();
      },
    );
  },
};
export function match() {
  const own = activity.find(
    (p) =>
      p.mine &&
      p.mySlot === slot &&
      p.game === activeGame?.id &&
      (!requested || requested === p.room),
  );
  const room = requested || own?.room;
  const members = activity
    .filter((p) => p.room === room && p.game === activeGame?.id)
    .map((p) => ({
      seat: p.seat,
      name: p.name,
      host: p.seat === room,
      values: frames.find((f) => f.seat === p.seat)?.values ?? [],
    }));
  return {
    watching,
    seat: watching ? 0 : (own?.seat ?? 0),
    members,
    ended: !!intent && boardReady && (!members.length || !!joinFailure),
  };
}
let lastSent = 0,
  pending: number | undefined;
export function sendFrame(values: number[]) {
  if (!db || watching || !game || !ready || !me() || joinFailure) return;
  clearTimeout(pending);
  const send = () => {
    lastSent = Date.now();
    const connection = db;
    if (!connection) return;
    monitor(connection.reducers.sendFrame({ slot, values })).catch(() => {
      if (db !== connection) return;
      problem = "Live updates interrupted.";
      report();
    });
  };
  const delay = 95 - (Date.now() - lastSent);
  if (delay <= 0) send();
  else pending = window.setTimeout(send, delay);
}
export async function switchProfile(next: number) {
  if (!db || !ready || !profiles.some((p) => p.slot === next))
    throw Error("Profile unavailable");
  await monitor(db.reducers.playAs({ game: "", slot: next }));
  sessionStorage.setItem(loginKey, String(next));
  localStorage.setItem(loginKey, String(next));
  location.reload();
}
const safeReturn = (s: unknown) => {
  if (typeof s !== "string") return "/";
  const [base, hash] = s.split("#");
  if (
    !["/", "/games/", "/friends/", ...games.map((g) => g.path)].includes(base)
  )
    return "/";
  return hash && /^(join|watch)\/\d{1,10}$/.test(hash)
    ? base + "#" + hash
    : base;
};
// Without SDK auto-reconnect a dropped socket can leave a reducer promise
// unresolved. Cancel the local wait, never replay an unconfirmed command.
let lifetime = new AbortController();
let fail = (_error?: unknown) => {};
async function monitor(call: Promise<void>) {
  const { signal } = lifetime;
  let cancel!: () => void;
  const interrupted = new Promise<never>((_, reject) => {
    cancel = () => reject(Error("Connection interrupted."));
    signal.addEventListener("abort", cancel);
  });
  const timer = window.setTimeout(() => fail(), 9000);
  try {
    await Promise.race([call, interrupted]);
  } catch (error) {
    if (
      !signal.aborted &&
      (requiresLogin(error) || String(error).includes("Reconnect to continue"))
    )
      fail(error);
    throw error;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}
function requiresLogin(error: unknown) {
  const status = (error as { status?: number })?.status;
  return (
    status === 401 || status === 403 || String(error).includes("Sign in again")
  );
}

export async function init(update: () => void) {
  report = update;
  if (!auth) return;
  if (path === "/callback/") {
    const url = location.href;
    history.replaceState(null, "", path);
    try {
      if (window.parent !== window) {
        await auth.signinSilentCallback(url);
        return;
      }
      const user = await withLoginLock(() => auth!.signinRedirectCallback(url));
      location.replace(safeReturn(user.state));
    } catch {
      problem =
        "Sign-in could not finish here. Return to the app where you started and retry.";
      update();
    }
    return;
  }
  let user = await auth.getUser();
  window.addEventListener("storage", (e) => {
    if (!e.key?.startsWith("oidc.user:")) return;
    void auth!.getUser().then((next) => {
      if (!next || !signed || next.profile.sub !== user?.profile.sub)
        location.reload();
      else if (next.id_token !== user.id_token) resume();
    });
  });
  signed = !!user?.id_token;
  if (signed && user) {
    loginKey = "arcade.profile." + VITE_CLIENT_ID + "." + user.profile.sub;
    slot = Number(
      sessionStorage.getItem(loginKey) ?? localStorage.getItem(loginKey) ?? 0,
    );
    if (!Number.isSafeInteger(slot) || slot < 0 || slot > 4294967295) slot = 0;
    sessionStorage.setItem(loginKey, String(slot));
  }
  update();
  let timer: number | undefined,
    retry: number | undefined,
    deadline: number | undefined,
    socket: DbConnection | undefined,
    probe: (() => void) | undefined,
    refreshing = false,
    waitingForWake = false,
    rejected = false,
    renewed = false,
    leaving = false,
    failures = 0,
    lastBeat = 0;

  function reset() {
    clearTimeout(timer);
    clearTimeout(retry);
    clearTimeout(deadline);
    clearTimeout(pending);
    const old = socket;
    socket = db = undefined;
    probe = undefined;
    lifetime.abort();
    lifetime = new AbortController();
    ready = boardReady = false;
    profiles = [];
    players = [];
    activity = [];
    standings = [];
    frames = [];
    old?.disconnect();
  }
  function expired() {
    reset();
    signed = false;
    problem = "Session expired. Sign in again to resume.";
    update();
  }
  function lost(error?: unknown) {
    if (leaving || (!signed && loginKey)) return;
    if (signed && requiresLogin(error)) {
      if (renewed) return expired();
      rejected = true;
    }
    reset();
    problem = rejected
      ? "Renewing sign-in…"
      : "Live connection interrupted. Reconnecting…";
    update();
    if (navigator.onLine) {
      const delay = Math.min(15000, 600 * 2 ** failures++);
      retry = window.setTimeout(connect, delay * (1 + Math.random() * 0.25));
    }
  }
  fail = lost;

  function resume() {
    if (leaving || !navigator.onLine || refreshing || (!signed && loginKey))
      return;
    if (waitingForWake && !document.hidden) {
      void renew();
      return;
    }
    // A phone can wake with a dead socket beyond the presence window.
    if (probe && Date.now() - lastBeat > 75000) {
      reset();
      update();
    }
    if (!socket) connect();
    else if (
      probe &&
      (Date.now() - lastBeat >= 5000 || (user && expiresInMs(user) <= 30000))
    )
      probe();
  }

  async function renew() {
    if (refreshing || !user) return;
    // Mobile browsers freeze background requests and silent login frames.
    // Defer the exchange until the page can actually receive the response.
    waitingForWake = document.hidden || !navigator.onLine;
    if (waitingForWake) return;
    refreshing = true;
    try {
      const next = await renewLogin(user);
      if (leaving) return;
      if (!next) return expired();
      user = next;
      renewed = true;
      rejected = false;
      // Credentials are fixed at socket creation. Re-subscribe with the
      // refreshed ID token, preserving the page and selected profile.
      reset();
      update();
    } catch {
      if (!leaving) {
        rejected = true;
        lost();
      }
      return;
    } finally {
      refreshing = false;
    }
    connect();
  }
  function connect() {
    if (leaving || socket || refreshing || (!signed && loginKey)) return;
    clearTimeout(retry);
    if (!navigator.onLine) return;
    if (signed && user && (rejected || expiresInMs(user) <= 30000)) {
      void renew();
      return;
    }
    const { signal } = lifetime;
    const drop = (error?: unknown) => {
      if (!signal.aborted) lost(error);
    };
    deadline = window.setTimeout(drop, 15000);
    socket = DbConnection.builder()
      .withUri(VITE_DB_URI)
      .withDatabaseName(VITE_DB_NAME)
      .withToken(signed ? user?.id_token : undefined)
      .onConnectError((_, error) => drop(error))
      .onDisconnect((_, error) => drop(error))
      .onConnect((c) => {
        if (signal.aborted) return;
        db = c;
        let castRoom = 0;
        let unsubscribe: (() => void) | undefined;
        const sync = () => {
          if (!boardReady || signal.aborted) return;
          if (activeGame?.id === "smack-town") {
            const room = requested || myArena(c)?.room || 0;
            if (room !== castRoom) {
              castRoom = room;
              unsubscribe?.();
              unsubscribe = undefined;
              if (room) {
                const sub = c
                  .subscriptionBuilder()
                  .subscribe("SELECT * FROM smack_video WHERE room = " + room);
                unsubscribe = () => sub.unsubscribe();
              }
            }
          }
          players = [...c.db.roster.iter()];
          profiles = [...c.db.myProfiles.iter()].sort(
            (a, b) => a.slot - b.slot,
          );
          standings = [...c.db.leaderboard.iter()];
          activity = [...c.db.activity.iter()];
          frames = [...c.db.frames.iter()];
          update();
        };
        let queued = false;
        const change = () => {
          if (!queued) {
            queued = true;
            queueMicrotask(() => {
              queued = false;
              sync();
            });
          }
        };
        for (const table of [
          c.db.roster,
          c.db.myProfiles,
          c.db.myProgress,
          c.db.leaderboard,
          c.db.activity,
          c.db.frames,
          c.db.smackRooms,
          c.db.mySmackSeats,
          c.db.smackVideo,
          c.db.explorers,
          c.db.myHeroes,
          c.db.realmState,
        ]) {
          table.onInsert(change);
          table.onDelete(change);
        }
        c.db.fruitRooms.onInsert(change);
        c.db.fruitRooms.onDelete(change);
        c.db.fruitRooms.onUpdate(change);
        c.db.smackRooms.onUpdate(change);
        c.db.smackVideo.onUpdate(change);
        let beating = false;
        async function beat() {
          if (beating || signal.aborted || refreshing) return;
          clearTimeout(timer);
          clearTimeout(deadline);
          if (signed && user && expiresInMs(user) <= 30000) {
            await renew();
            return;
          }
          beating = true;
          deadline = window.setTimeout(drop, 10000);
          try {
            if (signed)
              await c.reducers.playAs({ game: joinFailure ? "" : game, slot });
            if (signal.aborted) return;
            if (signed && joining && !joinFailure && game !== "emberdeep") {
              try {
                await c.reducers.joinMatch({ room: requested, slot });
              } catch (error) {
                if (signal.aborted || requiresLogin(error)) throw error;
                joinFailure = "This match is full or has ended.";
                await c.reducers.playAs({ game: "", slot });
              }
            }
          } catch (error) {
            if (signal.aborted) return;
            if (slot && String(error).includes("Unknown profile")) {
              sessionStorage.removeItem(loginKey);
              localStorage.removeItem(loginKey);
              location.reload();
            } else drop(error);
            return;
          }
          if (signal.aborted) return;
          clearTimeout(deadline);
          beating = renewed = false;
          failures = 0;
          lastBeat = Date.now();
          if (!boardReady) {
            ready = signed;
            boardReady = true;
            problem = joinFailure;
            probe = signed ? beat : undefined;
            sync();
          }
          if (signed && user)
            timer = window.setTimeout(
              beat,
              Math.min(25000, Math.max(0, expiresInMs(user) - 30000)),
            );
        }
        c.subscriptionBuilder()
          .onError(() => drop())
          .onApplied(beat)
          .subscribe([
            tables.leaderboard,
            tables.activity,
            tables.smackRooms,
            ...(path === "/friends/" ? [tables.fruitRooms] : []),
            ...(activeGame?.id === "smack-town" && signed && !watching
              ? [tables.mySmackSeats]
              : []),
            ...(activeGame?.id === "emberdeep"
              ? [
                  tables.explorers,
                  tables.realmState,
                  ...(signed && !watching ? [tables.myHeroes] : []),
                ]
              : []),
            ...(signed
              ? [tables.roster, tables.myProfiles, tables.myProgress]
              : []),
          ]);
        if (
          activeGame?.id !== "emberdeep" &&
          activeGame?.id !== "smack-town" &&
          (watching || (activeGame && activeGame.maxPlayers > 1))
        ) {
          const query = requested
            ? "SELECT * FROM frames WHERE room = " + requested
            : "SELECT * FROM frames";
          c.subscriptionBuilder().subscribe(query);
        }
      })
      .build();
  }
  connect();
  window.addEventListener("offline", () => lost());
  document.addEventListener("resume", resume);
  window.addEventListener("online", resume);
  window.addEventListener("focus", resume);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) resume();
  });
  window.addEventListener("pagehide", () => {
    leaving = true;
    reset();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });
}

// Persistent worlds have no host seat. Friends stay in the same world when the first player leaves.
export function worldState() {
  if (activeGame?.id !== "emberdeep") return;
  const publicRows = db && boardReady ? [...db.db.explorers.iter()] : [];
  const mine =
    ready && db && !watching
      ? [...db.db.myHeroes.iter()].find((p) => p.slot === slot)
      : undefined;
  const map = boardReady && db ? [...db.db.realmState.iter()][0] : undefined;
  return {
    signed: !!loginKey,
    expired: !!loginKey && !signed,
    connected: boardReady,
    focus: requested,
    watching,
    hero: mine?.data,
    realm: map?.data,
    players: publicRows.map(({ mySlot, mine, wave, ...p }) => ({
      ...p,
      self: mine && mySlot === slot,
      wave: Number(wave / 1000n),
    })),
    async act(action: string, target: number) {
      if (!ready || !me() || !db || watching || game !== "emberdeep")
        throw Error("Sign in and connect to play.");
      await monitor(db.reducers.venture({ action, target, slot }));
    },
  };
}

export const smackLobby = (room: number) =>
  db?.db.smackRooms.room.find(room)?.lobby;
function myArena(c: DbConnection) {
  return Array.from(c.db.mySmackSeats.iter()).find(
    (s) => s.connection.toHexString() === c.connectionId.toHexString(),
  );
}
export function arenaState() {
  if (activeGame?.id !== "smack-town") return;
  const peer = db && myArena(db);
  const room = requested || peer?.room || 0;
  return {
    room,
    seat: peer?.seat ?? 0,
    connected: boardReady || (!signed && !watching),
    signed,
    watching,
    joining,
    failed: !!joinFailure,
    lobby: smackLobby(room),
    frame: db?.db.smackVideo.room.find(room)?.frame,
    async act(op: string, body: string) {
      if (
        !ready ||
        !db ||
        watching ||
        game !== "smack-town" ||
        joinFailure ||
        !me()
      )
        throw Error("Sign in and join an open fight.");
      await monitor(db.reducers.smack({ op, body, slot }));
    },
  };
}
