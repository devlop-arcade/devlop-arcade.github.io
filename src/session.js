import { UserManager, WebStorageStateStore } from "oidc-client-ts";
import { DbConnection, tables } from "./bindings";
const { VITE_CLIENT_ID, VITE_DB_URI, VITE_DB_NAME } = import.meta.env;
export const auth = VITE_CLIENT_ID && VITE_DB_URI && VITE_DB_NAME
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
export let db, players = [], signed = false, problem = "", ready = false;
export const me = () => players.find((p) => p.me);
const path = location.pathname;
const game = path === "/whack-a-mole/" ? "whack-a-mole" : "";
const safeReturn = (s) => typeof s === "string" &&
    ["/", "/games/", "/friends/", "/whack-a-mole/"].includes(s)
    ? s
    : "/";
export async function init(update) {
    if (!auth)
        return;
    if (path === "/callback/") {
        const url = location.href;
        history.replaceState(null, "", path);
        try {
            const user = await auth.signinRedirectCallback(url);
            location.replace(safeReturn(user.state));
        }
        catch {
            problem =
                "Sign-in could not finish here. Return to the app where you started and retry.";
            update();
        }
        return;
    }
    const user = await auth.getUser();
    window.addEventListener("storage", (e) => {
        if (e.key?.startsWith("oidc.user:"))
            location.reload();
    });
    if (!user?.id_token || user.expired)
        return;
    signed = true;
    update();
    const token = user.id_token;
    let timer, retry;
    function lost() {
        clearInterval(timer);
        clearTimeout(retry);
        ready = false;
        players = [];
        db = undefined;
        problem = "Friends disconnected. Trying again…";
        update();
        retry = window.setTimeout(connect, 6000);
    }
    function connect() {
        if (user?.expired) {
            problem = "Session expired. Sign in again.";
            signed = false;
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
            .withToken(token)
            .onConnectError(lost)
            .onDisconnect(lost)
            .onConnect((c) => {
            db = c;
            problem = "";
            const beat = () => c.reducers.heartbeat({ game }).catch(() => c.disconnect());
            const sync = () => {
                if (ready) {
                    players = [...c.db.roster.iter()];
                    update();
                }
            };
            c.db.roster.onInsert(() => queueMicrotask(sync));
            c.db.roster.onDelete(() => queueMicrotask(sync));
            c.subscriptionBuilder()
                .onError(() => c.disconnect())
                .onApplied(() => {
                beat().then(() => {
                    if (c.isActive) {
                        ready = true;
                        sync();
                        timer = window.setInterval(beat, 25000);
                    }
                });
            })
                .subscribe(tables.roster);
        })
            .build();
    }
    connect();
    window.addEventListener("pagehide", () => db?.disconnect());
    window.addEventListener("pageshow", (e) => {
        if (e.persisted)
            location.reload();
    });
}
