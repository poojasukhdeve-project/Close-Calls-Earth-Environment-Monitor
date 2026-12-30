
import { startTrace } from '../lib/trace.js';
import { getCached } from '../lib/cache.js';
import { checkRateLimit } from '../lib/rate-limit.js';

const CACHE_TTL_MS = 60 * 60 * 1000;
const REQUESTS_PER_MINUTE = 30;

class UpstreamError extends Error {}

export async function GET(request) {
  const trace = startTrace(request);

  try {
    const rateLimit = checkRateLimit(
      request,
      'asteroids',
      REQUESTS_PER_MINUTE
    );

    if (!rateLimit.allowed) {
      return trace.send(
        { error: 'Too many requests. Please wait before trying again.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateLimit.retryAfterSeconds)
          }
        }
      );
    }

    const date = new URL(request.url).searchParams.get('date') || '';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return trace.send(
        { error: 'Invalid date. Use YYYY-MM-DD.' },
        { status: 400 }
      );
    }

    const apiKey = process.env.NASA_KEY;

    if (!apiKey) {
      return trace.send(
        { error: 'NASA API key is missing from server environment.' },
        { status: 500 }
      );
    }

    const nasaUrl = new URL(
      'https://api.nasa.gov/neo/rest/v1/feed'
    );

    nasaUrl.searchParams.set('start_date', date);
    nasaUrl.searchParams.set('end_date', date);
    nasaUrl.searchParams.set('api_key', apiKey);

    const result = await getCached(
      `asteroids:${date}`,
      CACHE_TTL_MS,
      async () => {
        const res = await trace.fetch(nasaUrl.toString(), {
          api: 'NASA asteroids'
        });

        if (!res.ok) {
          throw new UpstreamError(
            `NASA request failed (${res.status}). Please try again.`
          );
        }

        const data = await res.json();

        // Cache and send only the fields that the webpage needs.
        // Do not forward NASA's full response or its links.
        const asteroids = (data.near_earth_objects?.[date] || []).map((neo) => {
          const pass = neo.close_approach_data?.[0];

          return {
            name: neo.name,
            estimated_diameter: {
              meters: {
                estimated_diameter_max:
                  neo.estimated_diameter.meters.estimated_diameter_max
              }
            },
            close_approach_data: pass ? [{
              miss_distance: {
                lunar: pass.miss_distance.lunar
              },
              relative_velocity: {
                kilometers_per_hour:
                  pass.relative_velocity.kilometers_per_hour
              }
            }] : [],
            is_potentially_hazardous_asteroid:
              neo.is_potentially_hazardous_asteroid
          };
        });

        return {
          near_earth_objects: {
            [date]: asteroids
          }
        };
      }
    );

    return trace.send(result);

  } catch (error) {
    if (error instanceof UpstreamError) {
      return trace.send(
        { error: error.message },
        { status: 502 }
      );
    }

    console.error('Asteroid API error:', error);

    return trace.send(
      { error: 'Unable to fetch asteroid data. Please try again.' },
      { status: 500 }
    );
  }
}
