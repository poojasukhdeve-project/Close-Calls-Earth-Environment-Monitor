
import { startTrace } from '../lib/trace.js';
import { getCached } from '../lib/cache.js';
import { checkRateLimit } from '../lib/rate-limit.js';

const CACHE_TTL_MS = 10 * 60 * 1000;
const REQUESTS_PER_MINUTE = 30;

class UpstreamError extends Error {}

export async function GET(request) {
  const trace = startTrace(request);

  try {
    const rateLimit = checkRateLimit(
      request,
      'weather',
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

    const city =
      new URL(request.url).searchParams.get('city') || 'Nagpur';

    const apiKey = process.env.WEATHER_KEY;

    if (!apiKey) {
      return trace.send(
        { error: 'WeatherAPI key is missing from server environment.' },
        { status: 500 }
      );
    }

    const weatherUrl = new URL(
      'https://api.weatherapi.com/v1/current.json'
    );

    weatherUrl.searchParams.set('key', apiKey);
    weatherUrl.searchParams.set('q', city);
    weatherUrl.searchParams.set('aqi', 'no');

    const result = await getCached(
      `weather:${city}`,
      CACHE_TTL_MS,
      async () => {
        const response = await trace.fetch(weatherUrl.toString(), {
          api: 'WeatherAPI'
        });

        if (!response.ok) {
          throw new UpstreamError(
            `WeatherAPI request failed (${response.status}).`
          );
        }

        const data = await response.json();

        return {
          location: data.location.name,
          country: data.location.country,
          temperature_c: data.current.temp_c,
          condition: data.current.condition.text,
          humidity: data.current.humidity,
          wind_kph: data.current.wind_kph,
          feels_like_c: data.current.feelslike_c,
          observation_updated: data.current.last_updated,
          local_time: data.location.localtime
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

    console.error('Weather API error:', error);

    return trace.send(
      { error: 'Unable to fetch weather data.' },
      { status: 500 }
    );
  }
}
