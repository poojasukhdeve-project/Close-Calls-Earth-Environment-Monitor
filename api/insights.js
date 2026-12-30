
import { startTrace } from '../lib/trace.js';
import { checkRateLimit } from '../lib/rate-limit.js';

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const REQUESTS_PER_MINUTE = 5;

export async function POST(request) {
  const trace = startTrace(request);

  try {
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

    // 1. Check API key.
    const apiKey = process.env.GEMINI_KEY;

    if (!apiKey) {
      return trace.send(
        { success: false, error: 'Gemini API key is missing.' },
        { status: 500 }
      );
    }

    // 2. Read dashboard data.
    let body;

    try {
      body = await request.json();
    } catch {
      return trace.send(
        { success: false, error: 'Invalid JSON request body.' },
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
        { success: false, error: 'Invalid dashboard data.' },
        { status: 400 }
      );
    }

    // 3. Prepare dashboard information.
    const projectData = {
      weather,
      airQuality,
      asteroids
    };

    // 4. Create concise, structured AI prompt.
    const prompt = `
You are the environmental and space science assistant
for the Close Calls dashboard.

Analyze the supplied real dashboard data and produce
a complete daily report.

Use EXACTLY these four headings:

1. AIR QUALITY
Explain the AQI, its category, the main pollutant,
and practical precautions.

2. WEATHER CONDITIONS
Explain temperature, weather condition, humidity,
wind speed, and their possible everyday effects.

3. NEAR-EARTH ASTEROIDS
State the number of asteroids listed.
Identify the closest asteroid using its supplied miss distance.
Explain its estimated diameter, velocity and distance.
Clarify that a close approach does not automatically
mean a collision.

4. DAILY ENVIRONMENTAL SUMMARY
Summarize the weather and air quality.
Give three practical recommendations.

WRITING RULES:
- Target approximately 300–400 words.
- Write 3–4 meaningful sentences per section.
- Complete all four sections.
- Use clear, professional and simple language.
- Do not invent missing measurements.
- Only use the supplied dashboard data.
- Do not make unsupported medical or collision-risk claims.
- Clearly identify unavailable information.
- Avoid unnecessary repetition.
- Do not output markdown table syntax.
- End with a complete sentence.

DASHBOARD DATA:
${JSON.stringify(projectData)}
`;

    // 5. Gemini API configuration.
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
        maxOutputTokens: 4096
      }
    };

    // 6. Call Gemini with limited retries.
    const maxAttempts = 2;

    let response;
    let data = {};

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      response = await trace.fetch(url, {
        method: 'POST',
        api: 'Gemini',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify(requestBody)
      });

      try {
        data = await response.json();
      } catch {
        data = {};
      }

      if (response.ok) break;

      const status = response.status;

      // Do not retry quota or authentication errors.
      const retryable = [500, 502, 503, 504].includes(status);

      if (!retryable || attempt === maxAttempts - 1) {
        break;
      }

      const delay = 1000 * (2 ** attempt);

      console.log(
        `Gemini returned ${status}. Retrying in ${delay} ms.`
      );

      await sleep(delay);
    }

    // 7. Handle API errors.
    if (!response.ok) {
      const apiError = data.error || {};

      console.error('Gemini API error:', apiError);

      return trace.send(
        {
          success: false,
          error: apiError.message ||
            'Gemini is temporarily unavailable.',
          status: response.status,
          retryable: [500, 502, 503, 504].includes(
            response.status
          )
        },
        { status: 502 }
      );
    }

    // 8. Extract generated response.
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

    // 9. Check completion status.
    const finishReason = candidate.finishReason || null;
    const truncated = finishReason === 'MAX_TOKENS';

    console.log('Gemini response details:', {
      finishReason,
      characters: insight.length,
      truncated,
      usage: data.usageMetadata || null
    });

    // 10. Return report.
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
