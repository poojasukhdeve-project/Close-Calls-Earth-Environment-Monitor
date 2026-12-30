
import { startTrace } from '../lib/trace.js';
import { checkRateLimit } from '../lib/rate-limit.js';

const REQUESTS_PER_MINUTE = 5;
const GEMINI_TIMEOUT_MS = 25000;

export async function POST(request) {
  const trace = startTrace(request);

  try {
    // 1. Check rate limit
    const rateLimit = checkRateLimit(
      request,
      'insights',
      REQUESTS_PER_MINUTE
    );

    if (!rateLimit.allowed) {
      return trace.send(
        {
          success: false,
          error: 'Too many requests. Please wait before trying again.'
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateLimit.retryAfterSeconds)
          }
        }
      );
    }

    // 2. Check Gemini API key
    const apiKey = process.env.GEMINI_KEY;

    if (!apiKey) {
      return trace.send(
        {
          success: false,
          error: 'Gemini API key is missing.'
        },
        { status: 500 }
      );
    }

    // 3. Read dashboard data
    let body;

    try {
      body = await request.json();
    } catch {
      return trace.send(
        {
          success: false,
          error: 'Invalid JSON request body.'
        },
        { status: 400 }
      );
    }

    const {
      weather = {},
      airQuality = {},
      asteroids = []
    } = body || {};

    const validObject = (value) =>
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value);

    if (
      !validObject(weather) ||
      !validObject(airQuality) ||
      !Array.isArray(asteroids) ||
      asteroids.length > 30
    ) {
      return trace.send(
        {
          success: false,
          error: 'Invalid dashboard data.'
        },
        { status: 400 }
      );
    }

    // 4. Prepare dashboard information
    const projectData = {
      weather,
      airQuality,
      asteroids
    };

    // 5. Create a shorter AI prompt
    const prompt = `
You are the environmental and space science assistant
for the Close Calls dashboard.

Analyze the supplied real dashboard data.

Use EXACTLY these four headings:

1. AIR QUALITY
Explain the AQI, category, main pollutant and
one or two practical precautions.

2. WEATHER CONDITIONS
Summarize temperature, condition, humidity and wind.

3. NEAR-EARTH ASTEROIDS
State the number of asteroids listed.
Identify the closest asteroid using its supplied miss distance.
Mention its diameter and velocity when available.
Clarify that a close approach does not automatically
mean a collision.

4. DAILY ENVIRONMENTAL SUMMARY
Summarize the day's conditions and give three
practical recommendations.

WRITING RULES:
- Target approximately 150–200 words.
- Complete all four sections.
- Use clear, professional and simple language.
- Only use supplied dashboard data.
- Do not invent missing measurements.
- Avoid unsupported medical or collision-risk claims.
- Do not repeat information unnecessarily.
- End with a complete sentence.

DASHBOARD DATA:
${JSON.stringify(projectData)}
`;

    // 6. Configure Gemini
    const model = 'gemini-3.8-flash';

    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    const requestBody = {
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }]
        }
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 1200
      }
    };

    // 7. Call Gemini with a 25-second timeout
    let response;
    let data = {};

    try {
      response = await trace.fetch(url, {
        method: 'POST',
        api: 'Gemini',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS)
      });
    } catch (error) {
      if (
        error.name === 'TimeoutError' ||
        error.name === 'AbortError'
      ) {
        console.error('Gemini request timed out.');

        return trace.send(
          {
            success: false,
            error: 'Gemini took too long to respond. Please try again.'
          },
          { status: 504 }
        );
      }

      throw error;
    }

    // 8. Read Gemini response
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    // 9. Handle Gemini API errors
    if (!response.ok) {
      const apiError = data.error || {};

      console.error('Gemini API error:', {
        status: response.status,
        message: apiError.message || 'Unknown Gemini error'
      });

      return trace.send(
        {
          success: false,
          error:
            apiError.message ||
            'Gemini is temporarily unavailable.',
          status: response.status,
          retryable: [500, 502, 503, 504].includes(
            response.status
          )
        },
        { status: 502 }
      );
    }

    // 10. Extract generated insight
    const candidate = data.candidates?.[0];

    const insight = candidate?.content?.parts
      ?.map((part) => part.text || '')
      .join('\n')
      .trim();

    if (!insight) {
      return trace.send(
        {
          success: false,
          error: 'Gemini did not return a report.',
          finishReason: candidate?.finishReason || null
        },
        { status: 502 }
      );
    }

    // 11. Check completion status
    const finishReason = candidate.finishReason || null;
    const truncated = finishReason === 'MAX_TOKENS';

    console.log('Gemini response details:', {
      finishReason,
      characters: insight.length,
      truncated,
      usage: data.usageMetadata || null
    });

    // 12. Return generated report
    return trace.send({
      success: true,
      insight,
      model,
      finishReason,
      truncated,
      usage: data.usageMetadata || null
    });

  } catch (error) {
    console.error('Gemini insights error:', error);

    return trace.send(
      {
        success: false,
        error: 'Unable to generate AI insights. Please try again.'
      },
      { status: 500 }
    );
  }
}
