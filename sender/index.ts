import * as webpush from "web-push";
import { DbConnection, tables } from "../src/bindings/index";
import type { Delivery } from "../src/bindings/types";
function required(name: string) {
  const value = process.env[name];
  if (!value) throw Error("Missing " + name);
  return value;
}
webpush.setVapidDetails(
  required("VAPID_CONTACT"),
  required("VAPID_PUBLIC_KEY"),
  required("VAPID_PRIVATE_KEY"),
);
const busy = new Set<bigint>();
async function send(db: DbConnection, row: Delivery) {
  if (busy.has(row.job)) return;
  busy.add(row.job);
  let expired = false;
  try {
    const url = new URL(row.endpoint);
    if (
      url.protocol !== "https:" ||
      !/^(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(
        url.host,
      )
    )
      throw Error("Unsupported provider");
    await webpush.sendNotification(
      { endpoint: row.endpoint, keys: { auth: row.auth, p256dh: row.p256Dh } },
      JSON.stringify({ type: "test" }),
      { TTL: 300, timeout: 15000 },
    );
    console.log("Provider accepted test");
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    expired = status === 404 || status === 410;
    console.error("Test failed", status ?? "transport or configuration error");
  }
  await db.reducers.finish({ job: row.job, expired });
  busy.delete(row.job);
}
function stop() {
  console.error("Sender disconnected");
  process.exit(1);
}
DbConnection.builder()
  .withUri(required("DB_URI"))
  .withDatabaseName(required("DB_NAME"))
  .withToken(required("WORKER_TOKEN"))
  .onConnectError(stop)
  .onDisconnect(stop)
  .onConnect((db) => {
    db.db.outbox.onInsert((_, row) => {
      send(db, row).catch(stop);
    });
    db.subscriptionBuilder()
      .onError(stop)
      .onApplied(() => console.log("Listening for owner tests"))
      .subscribe(tables.outbox);
  })
  .build();
