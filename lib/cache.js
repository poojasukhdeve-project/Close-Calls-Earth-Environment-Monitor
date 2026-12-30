const entries = new Map();
const pendingLoads = new Map();
const MAX_ENTRIES = 100;

export async function getCached(key, ttlMs, load) {
  const now = Date.now();

  for (const [entryKey, entry] of entries) {
    if (entry.expiresAt <= now) {
      entries.delete(entryKey);
    }
  }

  const cached = entries.get(key);
  if (cached) {
    return cached.value;
  }

  const pending = pendingLoads.get(key);
  if (pending) {
    return pending;
  }

  const request = Promise.resolve().then(load);
  pendingLoads.set(key, request);

  try {
    const value = await request;
    entries.set(key, {
      value,
      expiresAt: Date.now() + ttlMs
    });

    if (entries.size > MAX_ENTRIES) {
      entries.delete(entries.keys().next().value);
    }

    return value;
  } finally {
    if (pendingLoads.get(key) === request) {
      pendingLoads.delete(key);
    }
  }
}
