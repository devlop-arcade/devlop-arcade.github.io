import { db } from "./session";
const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
export const supported = !!key &&
    "PushManager" in window &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    import.meta.env.PROD;
export async function subscription() {
    if (!supported)
        return null;
    return ((await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null);
}
export async function setNotifications(enabled) {
    if (!db)
        throw Error("Connect first.");
    if (enabled && (await Notification.requestPermission()) !== "granted")
        throw Error("Notifications blocked. Check your device settings.");
    let sub = await subscription();
    if (!sub && enabled)
        sub = await (await navigator.serviceWorker.ready).pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: key,
        });
    if (!sub)
        return;
    const { endpoint, keys } = sub.toJSON();
    try {
        await db.reducers.device({
            enabled,
            endpoint: endpoint,
            p256Dh: keys.p256dh,
            auth: keys.auth,
        });
    }
    catch (e) {
        if (enabled)
            await sub.unsubscribe();
        throw e;
    }
    if (!enabled)
        await sub.unsubscribe();
}
