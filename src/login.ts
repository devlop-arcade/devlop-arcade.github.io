import {
  ErrorResponse,
  UserManager,
  WebStorageStateStore,
  type User,
} from "oidc-client-ts";

const { VITE_CLIENT_ID, VITE_DB_URI, VITE_DB_NAME } = import.meta.env;
const callback = location.origin + "/callback/";
export const auth =
  VITE_CLIENT_ID && VITE_DB_URI && VITE_DB_NAME
    ? new UserManager({
        authority: "https://auth.spacetimedb.com/oidc",
        client_id: VITE_CLIENT_ID,
        response_type: "code",
        scope: "openid profile email",
        redirect_uri: callback,
        silent_redirect_uri: callback,
        userStore: new WebStorageStateStore({ store: localStorage }),
        automaticSilentRenew: false,
        requestTimeoutInSeconds: 10,
        silentRequestTimeoutInSeconds: 10,
        loadUserInfo: false,
        monitorSession: false,
      })
    : null;

// The database authenticates the ID token. User.expired describes the OAuth
// access token, which can remain valid after the ID token has expired.
export const expiresInMs = (user: User) =>
  (user.profile.exp ?? user.expires_at ?? 0) * 1000 - Date.now();

// Tabs share one login, even when they play different family profiles. Only
// one may rotate a refresh token at a time. Serialize logout with rotation.
export const withLoginLock = <T>(run: () => Promise<T>) =>
  navigator.locks ? navigator.locks.request("arcade.login", run) : run();

export function renewLogin(previous: User) {
  return withLoginLock(async () => {
    const current = await auth!.getUser();
    if (!current || current.profile.sub !== previous.profile.sub) return null;
    if (current.id_token !== previous.id_token && expiresInMs(current) > 30000)
      return current;
    try {
      // Earlier logins may only have an SSO cookie. oidc-client-ts then uses
      // prompt=none in an iframe and the same registered Pages callback.
      const next = await auth!.signinSilent();
      if (
        next?.profile.sub === previous.profile.sub &&
        next.id_token &&
        next.id_token !== previous.id_token &&
        expiresInMs(next) > 30000
      )
        return next;
    } catch (error) {
      // Timeouts, suspended iframes and network failures do not establish
      // that the login expired, even when navigator.onLine is still true.
      if (
        !navigator.onLine ||
        document.hidden ||
        !(error instanceof ErrorResponse) ||
        ![
          "login_required",
          "interaction_required",
          "consent_required",
          "account_selection_required",
          "invalid_grant",
          "access_denied",
        ].includes(error.error ?? "")
      )
        throw error;
    }
    return null;
  });
}
