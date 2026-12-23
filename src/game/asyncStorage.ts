import { SaveProgress, SerializedBattleState } from './types';
import { isOnline, SaveResult } from './storage';

const DB_NAME = 'element_frontline_idb_v1';
const STORE_NAME = 'kv';
export const IDB_SAVE_KEY = 'save_progress_v1';
export const IDB_ACTIVE_BATTLE_KEY = 'active_battle_v1';

interface WorkerRequest {
  id: number;
  op: 'put' | 'put_json' | 'get' | 'del';
  key: string;
  value?: unknown;
  buffer?: ArrayBuffer;
}

interface WorkerResponse {
  id: number;
  ok: boolean;
  value?: unknown;
  error?: string;
}

// Self-contained Web Worker script so JSON decode + IndexedDB I/O execute completely
// off the main animation thread (zero GC / structured-clone / localStorage stalls).
const WORKER_SCRIPT = `
const DB_NAME = '${DB_NAME}';
const STORE_NAME = '${STORE_NAME}';
const decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8') : null;
let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('idb open failed'));
    } catch (err) {
      reject(err);
    }
  });
  return dbPromise;
}

function decodeJsonBuffer(buf) {
  const bytes = new Uint8Array(buf);
  let text = '';
  if (decoder) {
    text = decoder.decode(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 4096) {
      text += String.fromCharCode.apply(null, bytes.subarray(i, i + 4096));
    }
  }
  return JSON.parse(text);
}

self.onmessage = async (ev) => {
  const msg = ev.data;
  if (!msg || typeof msg.id !== 'number') return;
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, msg.op === 'get' ? 'readonly' : 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    if (msg.op === 'put' || msg.op === 'put_json') {
      const payload = msg.op === 'put_json' && msg.buffer ? decodeJsonBuffer(msg.buffer) : msg.value;
      store.put(payload, msg.key);
      await new Promise((res, rej) => {
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
        tx.onabort = () => rej(tx.error);
      });
      self.postMessage({ id: msg.id, ok: true });
    } else if (msg.op === 'get') {
      const req = store.get(msg.key);
      const val = await new Promise((res, rej) => {
        req.onsuccess = () => res(req.result ?? null);
        req.onerror = () => rej(req.error);
      });
      self.postMessage({ id: msg.id, ok: true, value: val });
    } else if (msg.op === 'del') {
      store.delete(msg.key);
      await new Promise((res, rej) => {
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
      self.postMessage({ id: msg.id, ok: true });
    }
  } catch (err) {
    self.postMessage({ id: msg.id, ok: false, error: String(err) });
  }
};
`;

let workerInstance: Worker | null = null;
let workerFailed = false;
let reqSeq = 1;
const pending = new Map<number, (resp: WorkerResponse) => void>();
const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

function getWorker(): Worker | null {
  if (
    workerFailed ||
    typeof Worker === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof indexedDB === 'undefined'
  ) {
    return null;
  }
  if (workerInstance) return workerInstance;
  try {
    const blob = new Blob([WORKER_SCRIPT], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const w = new Worker(url);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    w.onmessage = (ev: MessageEvent<WorkerResponse>) => {
      const cb = pending.get(ev.data.id);
      if (cb) {
        pending.delete(ev.data.id);
        cb(ev.data);
      }
    };
    w.onerror = () => {
      workerFailed = true;
      workerInstance = null;
      for (const cb of pending.values()) {
        cb({ id: -1, ok: false, error: 'worker error' });
      }
      pending.clear();
    };
    workerInstance = w;
    return w;
  } catch {
    workerFailed = true;
    return null;
  }
}

// Fallback main-thread async IndexedDB when Blob Workers are blocked by CSP
let mainDbPromise: Promise<IDBDatabase> | null = null;
function openMainIdb(): Promise<IDBDatabase> {
  if (mainDbPromise) return mainDbPromise;
  mainDbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('indexedDB unavailable'));
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('idb error'));
    } catch (err) {
      reject(err);
    }
  });
  return mainDbPromise;
}

function sendWorker(
  op: WorkerRequest['op'],
  key: string,
  value?: unknown,
  buffer?: ArrayBuffer
): Promise<WorkerResponse> {
  const w = getWorker();
  if (!w) {
    return (async () => {
      try {
        const db = await openMainIdb();
        const tx = db.transaction(STORE_NAME, op === 'get' ? 'readonly' : 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        if (op === 'put' || op === 'put_json') {
          let payload = value;
          if (op === 'put_json' && buffer) {
            const text =
              typeof TextDecoder !== 'undefined'
                ? new TextDecoder('utf-8').decode(new Uint8Array(buffer))
                : '';
            payload = text ? JSON.parse(text) : value;
          }
          store.put(payload, key);
          await new Promise<void>((res, rej) => {
            tx.oncomplete = () => res();
            tx.onerror = () => rej(tx.error);
          });
          return { id: 0, ok: true };
        }
        if (op === 'get') {
          const r = store.get(key);
          const v = await new Promise<unknown>((res, rej) => {
            r.onsuccess = () => res(r.result ?? null);
            r.onerror = () => rej(r.error);
          });
          return { id: 0, ok: true, value: v };
        }
        store.delete(key);
        await new Promise<void>((res, rej) => {
          tx.oncomplete = () => res();
          tx.onerror = () => rej(tx.error);
        });
        return { id: 0, ok: true };
      } catch (err) {
        return { id: 0, ok: false, error: String(err) };
      }
    })();
  }
  return new Promise((resolve) => {
    const id = reqSeq++;
    pending.set(id, resolve);
    try {
      const msg: WorkerRequest = { id, op, key, value, buffer };
      if (buffer) {
        w.postMessage(msg, [buffer]);
      } else {
        w.postMessage(msg);
      }
    } catch (err) {
      pending.delete(id);
      resolve({ id, ok: false, error: String(err) });
    }
  });
}

// Per-key latest-wins double buffer so rapid/overlapping saves NEVER pile up IDB transactions.
interface BufferedWrite {
  jsonString?: string;
  value?: unknown;
  resolvers: Array<(res: SaveResult) => void>;
}
const inFlightKeys = new Set<string>();
const bufferedWrites = new Map<string, BufferedWrite>();

function encodeToBuffer(jsonString: string): ArrayBuffer | undefined {
  if (!encoder) return undefined;
  return encoder.encode(jsonString).buffer;
}

function enqueueBufferedPut(key: string, jsonString: string | undefined, fallbackValue?: unknown): Promise<SaveResult> {
  if (!isOnline()) {
    return Promise.resolve({ ok: false, reason: 'offline' });
  }
  return new Promise<SaveResult>((resolve) => {
    const existing = bufferedWrites.get(key);
    if (existing) {
      // Latest snapshot wins; drop intermediate stale writes cleanly
      existing.jsonString = jsonString;
      existing.value = fallbackValue;
      existing.resolvers.push(resolve);
    } else {
      bufferedWrites.set(key, {
        jsonString,
        value: fallbackValue,
        resolvers: [resolve],
      });
    }
    drainBufferedKey(key);
  });
}

function drainBufferedKey(key: string): void {
  if (inFlightKeys.has(key)) return;
  const entry = bufferedWrites.get(key);
  if (!entry) return;
  bufferedWrites.delete(key);
  inFlightKeys.add(key);

  const buf = entry.jsonString && getWorker() ? encodeToBuffer(entry.jsonString) : undefined;
  const promise = buf
    ? sendWorker('put_json', key, undefined, buf)
    : sendWorker('put', key, entry.value ?? (entry.jsonString ? JSON.parse(entry.jsonString) : null));

  void promise
    .then((resp) => {
      const result: SaveResult = resp.ok ? { ok: true } : { ok: false, reason: 'error' };
      for (let i = 0; i < entry.resolvers.length; i++) {
        entry.resolvers[i](result);
      }
    })
    .finally(() => {
      inFlightKeys.delete(key);
      // Immediately flush only the newest snapshot if more saves arrived while writing
      if (bufferedWrites.has(key)) {
        drainBufferedKey(key);
      }
    });
}

export function requestPersistentStorage(): void {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {
        // ignore unsupported browser denial
      });
    }
  } catch {
    // ignore
  }
}

export function saveActiveBattleJsonAsync(jsonString: string): Promise<SaveResult> {
  return enqueueBufferedPut(IDB_ACTIVE_BATTLE_KEY, jsonString);
}

export function saveActiveBattleAsync(snapshot: SerializedBattleState): Promise<SaveResult> {
  return enqueueBufferedPut(IDB_ACTIVE_BATTLE_KEY, JSON.stringify(snapshot), snapshot);
}

export async function loadActiveBattleAsync(): Promise<SerializedBattleState | null> {
  const resp = await sendWorker('get', IDB_ACTIVE_BATTLE_KEY);
  if (!resp.ok || !resp.value) return null;
  const parsed = resp.value as Partial<SerializedBattleState>;
  if (
    parsed.version !== 1 ||
    typeof parsed.stageId !== 'string' ||
    typeof parsed.durability !== 'number' ||
    parsed.durability <= 0 ||
    !Array.isArray(parsed.operators) ||
    !Array.isArray(parsed.enemies) ||
    !Array.isArray(parsed.spawnQueue)
  ) {
    return null;
  }
  if (typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt > 12 * 60 * 60 * 1000) {
    void clearActiveBattleAsync();
    return null;
  }
  return parsed as SerializedBattleState;
}

export async function clearActiveBattleAsync(): Promise<void> {
  const stale = bufferedWrites.get(IDB_ACTIVE_BATTLE_KEY);
  if (stale) {
    bufferedWrites.delete(IDB_ACTIVE_BATTLE_KEY);
    for (let i = 0; i < stale.resolvers.length; i++) {
      stale.resolvers[i]({ ok: true });
    }
  }
  await sendWorker('del', IDB_ACTIVE_BATTLE_KEY);
}

export function saveProgressAsync(save: SaveProgress): Promise<SaveResult> {
  // Always run through the zero-copy latest-wins double buffer so progress updates never block frames
  return enqueueBufferedPut(IDB_SAVE_KEY, JSON.stringify(save), save);
}
