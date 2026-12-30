const requests = new Map();
const MAX_TRACKED_VISITORS = 10000;
const DEFAULT_WINDOW_MS = 60 * 1000;

function getVisitorKey(request) {
  const forwardedFor = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const address = forwardedFor?.split(',')[0].trim() || realIp?.trim() || 'unknown';

  return address;
}

export function checkRateLimit(
  request,
  scope,
  maxRequests,
  windowMs = DEFAULT_WINDOW_MS
) {
  const now = Date.now();

  for (const [key, entry] of requests) {
    if (entry.resetAt <= now) {
      requests.delete(key);
    }
  }

  const key = `${scope}:${getVisitorKey(request)}`;
  let entry = requests.get(key);

  if (!entry || entry.resetAt <= now) {
    entry = {
      count: 0,
      resetAt: now + windowMs
    };
    requests.set(key, entry);
  }

  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((entry.resetAt - now) / 1000)
      )
    };
  }

  entry.count++;

  if (requests.size > MAX_TRACKED_VISITORS) {
    requests.delete(requests.keys().next().value);
  }

  return {
    allowed: true,
    retryAfterSeconds: 0
  };
}
