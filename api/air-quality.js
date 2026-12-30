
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
      'air-quality',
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

    const apiKey = process.env.IQAIR_KEY;

    if (!apiKey) {
      return trace.send(
        { error: 'IQAir API key is missing from server environment.' },
        { status: 500 }
      );
    }

    const airQualityUrl = new URL(
      'https://api.airvisual.com/v2/city'
    );

    airQualityUrl.searchParams.set('city', 'Nagpur');
    airQualityUrl.searchParams.set('state', 'Maharashtra');
    airQualityUrl.searchParams.set('country', 'India');
    airQualityUrl.searchParams.set('key', apiKey);

    const result = await getCached(
      'air-quality:Nagpur:Maharashtra:India',
      CACHE_TTL_MS,
      async () => {
        const response = await trace.fetch(
          airQualityUrl.toString(),
          { api: 'IQAir' }
        );

        const data = await response.json();

        if (!response.ok || data.status !== 'success') {
          throw new UpstreamError(
            `IQAir request failed (${response.status}).`
          );
        }

        const current = data.data.current;

        return {
          city: data.data.city,
          state: data.data.state,
          country: data.data.country,
          aqi_us: current.pollution?.aqius ?? null,
          main_pollutant: current.pollution?.mainus ?? null,
          temperature_c: current.weather?.tp ?? null,
          humidity: current.weather?.hu ?? null,
          wind_speed_m_s: current.weather?.ws ?? null,
          observed_at: current.pollution?.ts ?? null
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

    console.error('IQAir API error:', error);

    return trace.send(
      { error: 'Unable to fetch air quality data.' },
      { status: 500 }
    );
  }
}
