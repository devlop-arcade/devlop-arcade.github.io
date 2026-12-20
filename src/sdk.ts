/** Games receive capabilities only. Same-origin code still requires review. */
export type Snapshot = {
  readonly player: { readonly name: string } | null;
  readonly online: boolean;
  readonly arena?: ReturnType<typeof import("./session").arenaState>;
  readonly world?: ReturnType<typeof import("./session").worldState>;
  readonly match: ReturnType<typeof import("./session").match>;
  readonly friends: readonly { readonly name: string; readonly game: string }[];
};
export function createSDK(
  id: string,
  scope: string,
  getState: () => Snapshot,
  signIn: () => void,
  progress?: {
    read: () => { best: number; badges: string[] } | undefined;
    record: (score: number, badge: string) => void;
  },
  sendFrame: (values: number[]) => void = () => {},
  storage: Storage = localStorage,
) {
  const prefix = "arcade.v1." + encodeURIComponent(scope) + "." + id + ".";
  const key = prefix + "best";
  const best = () =>
    Math.max(Number(storage.getItem(key)) || 0, progress?.read()?.best ?? 0);
  const achievement = (name: string) => {
    if (!/^[a-z0-9-]{1,48}$/.test(name)) throw Error("Invalid achievement ID");
    return prefix + "achievement." + name;
  };
  const listeners = new Set<(state: Snapshot) => void>();
  const sdk = {
    gameId: id,
    saveData: {
      read: () => storage.getItem(prefix + "settings"),
      save: (value: string) => {
        if (value.length < 512000) storage.setItem(prefix + "settings", value);
      },
    },
    sendFrame,
    session: getState,
    signIn,
    subscribe(fn: (state: Snapshot) => void) {
      listeners.add(fn);
      fn(getState());
      return () => {
        listeners.delete(fn);
      };
    },
    scores: {
      best,
      submit(points: number) {
        if (!Number.isSafeInteger(points) || points < 0)
          throw Error("Invalid score");
        const high = Math.max(best(), points);
        storage.setItem(key, String(high));
        progress?.record(points, "");
        return high;
      },
    },
    achievements: {
      has: (name: string) =>
        storage.getItem(achievement(name)) === "1" ||
        !!progress?.read()?.badges.includes(name),
      unlock(name: string) {
        const key = achievement(name);
        if (
          storage.getItem(key) === "1" ||
          progress?.read()?.badges.includes(name)
        )
          return false;
        storage.setItem(key, "1");
        progress?.record(0, name);
        return true;
      },
    },
  };
  return {
    sdk,
    refresh() {
      for (const fn of listeners) fn(getState());
    },
    dispose() {
      listeners.clear();
    },
  };
}
export type ArcadeSDK = ReturnType<typeof createSDK>["sdk"];
