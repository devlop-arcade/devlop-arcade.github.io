import { UserManager, WebStorageStateStore } from "oidc-client-ts";
import { DbConnection, tables } from "./bindings";
import games from "virtual:games";
import type {
  Player,
  MyProfile,
  Standing,
  GameFrame,
  LivePlayer,
} from "./bindings/types";
const { VITE_CLIENT_ID, VITE_DB_URI, VITE_DB_NAME } = import.meta.env;
export const auth =
  VITE_CLIENT_ID && VITE_DB_URI && VITE_DB_NAME
    ? new UserManager({
        authority: "https://auth.spacetimedb.com/oidc",
        client_id: VITE_CLIENT_ID,
        response_type: "code",
        scope: "openid profile email",
        redirect_uri: location.origin + "/callback/",
        userStore: new WebStorageStateStore({ store: localStorage }),
        automaticSilentRenew: false,
        loadUserInfo: false,
        monitorSession: false,
      })
    : null;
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
    db.reducers.recordProgress({ slot, game, points, badge }).catch(() => {
      problem = "Saved on this device. Online score could not sync.";
      report();
    });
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
    db?.reducers.sendFrame({ slot, values }).catch(() => {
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
  await db.reducers.playAs({ game: "", slot: next });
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
export async function init(update: () => void) {
  report = update;
  if (!auth) return;
  if (path === "/callback/") {
    const url = location.href;
    history.replaceState(null, "", path);
    try {
      const user = await auth.signinRedirectCallback(url);
      location.replace(safeReturn(user.state));
    } catch {
      problem =
        "Sign-in could not finish here. Return to the app where you started and retry.";
      update();
    }
    return;
  }
  const user = await auth.getUser();
  window.addEventListener("storage", (e) => {
    if (e.key?.startsWith("oidc.user:")) location.reload();
  });
  signed = !!user?.id_token && !user.expired;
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
    leaving = false;
  function lost() {
    clearInterval(timer);
    clearTimeout(retry);
    ready = boardReady = false;
    profiles = [];
    players = [];
    activity = [];
    standings = [];
    frames = [];
    db = undefined;
    if (!leaving) {
      problem = "Live connection interrupted. Reconnecting…";
      update();
      retry = window.setTimeout(connect, 6000);
    }
  }
  function connect() {
    if (signed && user?.expired) {
      signed = false;
      problem = "Session expired. Sign in again.";
      update();
      return;
    }
    if (!navigator.onLine) {
      lost();
      return;
    }
    DbConnection.builder()
      .withUri(VITE_DB_URI)
      .withDatabaseName(VITE_DB_NAME)
      .withToken(signed ? user?.id_token : undefined)
      .onConnectError(lost)
      .onDisconnect(lost)
      .onConnect((c) => {
        db = c;
        problem = "";
        let castRoom = 0;
        let unsubscribe: (() => void) | undefined;
        const sync = () => {
          if (!boardReady) return;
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
        c.db.smackRooms.onUpdate(change);
        c.db.smackVideo.onUpdate(change);
        async function beat() {
          try {
            await c.reducers.playAs({ game: joinFailure ? "" : game, slot });
            if (joining && !joinFailure && game !== "emberdeep") {
              try {
                await c.reducers.joinMatch({ room: requested, slot });
              } catch {
                joinFailure = problem = "This match is full or has ended.";
                await c.reducers.playAs({ game: "", slot });
              }
            }
          } catch (error) {
            if (slot && String(error).includes("Unknown profile")) {
              sessionStorage.removeItem(loginKey);
              localStorage.removeItem(loginKey);
              location.reload();
            } else c.disconnect();
          }
        }
        c.subscriptionBuilder()
          .onError(() => c.disconnect())
          .onApplied(async () => {
            if (signed) await beat();
            if (!c.isActive) return;
            ready = signed;
            boardReady = true;
            sync();
            if (signed) timer = window.setInterval(beat, 25000);
          })
          .subscribe([
            tables.leaderboard,
            tables.activity,
            tables.smackRooms,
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
  window.addEventListener("pagehide", () => {
    leaving = true;
    clearInterval(timer);
    clearTimeout(retry);
    db?.disconnect();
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
    signed,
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
      await db.reducers.venture({ action, target, slot });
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
      await db.reducers.smack({ op, body, slot });
    },
  };
}
