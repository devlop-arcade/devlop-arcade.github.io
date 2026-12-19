// Cloudflare scheduled worker. No public routes or user-supplied targets.
import { buildPushPayload } from "@block65/webcrypto-web-push";
const origin = "https://maincloud.spacetimedb.com/v1/database/devlop-arcade";
const providers =
  /^(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
export default {
  async scheduled(_event, env) {
    async function database(path, body, type) {
      const result = await fetch(origin + path, {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + env.WORKER_TOKEN,
          "Content-Type": type,
        },
        body,
      });
      if (!result.ok) throw Error("Database HTTP " + result.status);
      return result;
    }
    const result = await database("/sql", "SELECT * FROM outbox", "text/plain");
    const [queue] = await result.json();
    for (const [id, endpoint, auth, p256dh] of queue.rows) {
      if (!Number.isSafeInteger(id)) throw Error("Invalid delivery ID");
      const url = new URL(endpoint);
      if (
        url.protocol !== "https:" ||
        !providers.test(url.host) ||
        url.username ||
        url.password
      )
        throw Error("Unsupported delivery host");
      const payload = await buildPushPayload(
        { data: { type: "test" }, options: { ttl: 300, urgency: "high" } },
        { endpoint, expirationTime: null, keys: { auth, p256dh } },
        {
          subject: "https://github.com/devlop-arcade/devlop-arcade.github.io",
          publicKey: env.VAPID_PUBLIC_KEY,
          privateKey: env.VAPID_PRIVATE_KEY,
        },
      );
      const response = await fetch(endpoint, {
        ...payload,
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      console.log("Test push HTTP", response.status);
      if (response.status >= 500 || response.status === 429) continue;
      const expired = response.status === 404 || response.status === 410;
      await database(
        "/call/finish",
        JSON.stringify([id, expired]),
        "application/json",
      );
    }
  },
};
