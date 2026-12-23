// #746 #223: notes and reviews written without signal stay on this tablet and
// are sent when it is back. Nothing is dropped: an entry leaves only when the
// server takes it, or its writer deletes one the server refused.
//
// The tablets are shared and this text is sensitive, so it is stored encrypted
// (AES-GCM) with a key the server hands its author and that is held in memory
// only. Clearing on sign-out instead would throw away unsent work. Without
// crypto.subtle (plain http) entries stay in memory and are never stored.
//
// Any signed-in write can be queued here: notes, reviews and checklist ticks
// are; check-in taps could be, later.

export interface IOutboxEntry {
  at: number; // when it was written
  body: unknown;
  error?: string; // why the server refused it
  id: string; // for notes, also the server's once-only key
  label: string; // shown in the status bar: never the text itself
  method: "PATCH" | "POST" | "PUT";
  url: string;
}

const PREFIX = "census-outbox:";
let owner = 0;
let key: CryptoKey | null = null;
let unreadable = 0;
let isStuck = false; // the last try found no connection
// per author, so a memory-only entry survives a sign-out on this page
const queues = new Map<number, Map<string, IOutboxEntry>>();
const listeners = new Set<() => void>();
let snapshot = {
  entries: [] as IOutboxEntry[],
  isStored: true,
  isStuck: false,
  others: 0, // waiting for someone who is not signed in
  unreadable: 0,
};

const queue = (who = owner) => {
  let q = queues.get(who);
  if (!q) queues.set(who, (q = new Map()));
  return q;
};
// a count only: nothing here can be read without its writer's key
const countOthers = () => {
  const ids = new Set<string>();
  for (const name of Object.keys(localStorage))
    if (name.startsWith(PREFIX)) ids.add(name.slice(PREFIX.length));
  for (const [who, q] of queues)
    for (const id of q.keys()) ids.add(`${who}:${id}`);
  return [...ids].filter((id) => !owner || !id.startsWith(`${owner}:`)).length;
};
const publish = () => {
  snapshot = {
    entries: owner ? [...queue().values()].sort((a, b) => a.at - b.at) : [],
    isStored: Boolean(key),
    isStuck,
    others: countOthers(),
    unreadable,
  };
  listeners.forEach((listener) => listener());
};
export const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const getOutbox = () => snapshot;

const toText = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const toBytes = (text: string) =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const slot = (who: number, id: string) => `${PREFIX}${who}:${id}`;

// one storage row per entry, so tabs and unreadable rows never clobber others
const store = async (who: number, entry: IOutboxEntry) => {
  if (!key) return;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt(
    { iv, name: "AES-GCM" },
    key,
    new TextEncoder().encode(JSON.stringify(entry))
  );
  try {
    localStorage.setItem(
      slot(who, entry.id),
      `${toText(iv)}.${toText(new Uint8Array(sealed))}`
    );
  } catch {
    // storage full or blocked: still in memory
  }
};
const drop = (who: number, id: string) => {
  queue(who).delete(id);
  localStorage.removeItem(slot(who, id));
};

const load = async (who: number) => {
  unreadable = 0;
  if (!key) return;
  for (const name of Object.keys(localStorage)) {
    if (!name.startsWith(`${PREFIX}${who}:`)) continue;
    try {
      const [iv, sealed] = (localStorage.getItem(name) ?? "").split(".");
      const plain = await crypto.subtle.decrypt(
        { iv: toBytes(iv), name: "AES-GCM" },
        key,
        toBytes(sealed)
      );
      const entry: IOutboxEntry = JSON.parse(new TextDecoder().decode(plain));
      // memory wins: it is newer if storing ever failed
      if (!queue(who).has(entry.id)) queue(who).set(entry.id, entry);
    } catch {
      unreadable += 1;
    }
  }
};

const fetchKey = async () => {
  const who = owner;
  if (!who || key || !globalThis.crypto?.subtle) return;
  try {
    const res = await fetch("/api/auth/outbox-key", {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return;
    const imported = await crypto.subtle.importKey(
      "raw",
      toBytes((await res.json()).key),
      "AES-GCM",
      false,
      ["decrypt", "encrypt"]
    );
    if (who !== owner) return;
    key = imported;
    await load(who);
    // anything written before the key arrived
    for (const entry of queue(who).values()) await store(who, entry);
    publish();
  } catch {
    // no connection yet; the next flush tries again
  }
};

// "sent", "queued" (no connection, signed out on the server, or the app is
// read-only for now), or a refusal
const post = async (
  entry: IOutboxEntry
): Promise<"queued" | "sent" | Error> => {
  try {
    const res = await fetch(entry.url, {
      body: JSON.stringify(entry.body),
      method: entry.method,
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return "sent";
    if (res.status >= 500 || [401, 408, 423, 429].includes(res.status))
      return "queued";
    const { message } = await res.json().catch(() => ({ message: "" }));
    return new Error(message || `Refused (${res.status})`);
  } catch {
    return "queued";
  }
};

let flushing: null | Promise<void> = null;
// send what the signed-in author has waiting, oldest first
export const flush = (retryRefused = false) => {
  flushing ??= (async () => {
    await fetchKey();
    const who = owner;
    if (!who) return;
    for (const entry of [...queue(who).values()].sort((a, b) => a.at - b.at)) {
      if (who !== owner) break;
      if (entry.error && !retryRefused) continue;
      const result = await post(entry);
      // rewritten while it was on its way: the newer wording still goes
      if (queue(who).get(entry.id) !== entry) continue;
      if (result === "queued") {
        isStuck = true;
        publish();
        break;
      }
      isStuck = false;
      if (result === "sent") drop(who, entry.id);
      else {
        const refused = { ...entry, error: result.message };
        queue(who).set(entry.id, refused);
        await store(who, refused);
      }
      publish();
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
};

// who is signed in: 0 hides every entry and forgets the key
export const openOutbox = (shiftboardId: number) => {
  if (shiftboardId !== owner) {
    owner = shiftboardId;
    key = null;
    unreadable = 0;
    isStuck = false;
    publish();
  }
  // a send for the last person may still be on its way
  return (flushing ?? Promise.resolve()).then(() => flush());
};

export const deleteEntry = (id: string) => {
  drop(owner, id);
  publish();
};

// Keep a write, then try to send it. Throws what the server says when it
// refuses outright, so the form keeps the text and shows why.
export const send = async (
  entry: Omit<IOutboxEntry, "at">
): Promise<"queued" | "sent"> => {
  const who = owner;
  const kept: IOutboxEntry = { at: Date.now(), ...entry };
  queue(who).set(kept.id, kept);
  await store(who, kept);
  publish();
  // older entries first: a flush under way may already be past this one
  await flushing;
  await flush();
  const now = queue(who).get(kept.id);
  if (!now) return "sent";
  if (now.error) {
    drop(who, kept.id);
    publish();
    throw new Error(now.error);
  }
  return "queued";
};

// memory-only entries would be lost with the page
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", (event) => {
    if (!key && [...queues.values()].some((q) => q.size))
      event.preventDefault();
  });
}
