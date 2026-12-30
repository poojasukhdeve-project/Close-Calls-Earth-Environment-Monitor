
// Close Calls: Shows asteroids passing near Earth,
// current weather and air quality in Nagpur.
// All API requests are handled securely by our backend.

const dayInput = document.getElementById('day');
const summary = document.getElementById('summary');

const chart = [
  document.getElementById('sky'),
  document.getElementById('list')
];

// Track API requests for the Request Inspector.
const seenRequests = [];

// ----------------------------------------
// WEATHER AND AIR QUALITY CARD CONTAINER
// ----------------------------------------

const cardsContainer = document.createElement('div');

cardsContainer.style.cssText = `
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  width: 100%;
  margin: 24px 0;
  align-items: stretch;
`;

summary.insertAdjacentElement('afterend', cardsContainer);

// Shared card styling.
const cardStyle = `
  box-sizing: border-box;
  flex: 1 1 320px;
  min-width: 0;
  padding: 20px 24px;
  border: 1px solid rgba(255,255,255,0.2);
  border-radius: 14px;
  background: rgba(255,255,255,0.08);
  color: #ffffff;
`;

// ----------------------------------------
// WEATHER CARD
// ----------------------------------------

const weatherCard = document.createElement('section');

weatherCard.style.cssText = cardStyle;

weatherCard.innerHTML = `
  <h2 style="margin:0 0 12px;font-size:20px;">
    Nagpur Weather
  </h2>

  <p id="weather-status">Loading weather...</p>

  <button
    id="refresh-weather"
    type="button"
    style="
      padding: 10px 16px;
      border: 0;
      border-radius: 8px;
      cursor: pointer;
      margin-top: 12px;
      font-weight: 600;
    "
  >
    Refresh Weather
  </button>
`;

// ----------------------------------------
// AIR QUALITY CARD
// ----------------------------------------

const airQualityCard = document.createElement('section');

airQualityCard.style.cssText = cardStyle;

airQualityCard.innerHTML = `
  <h2 style="margin:0 0 12px;font-size:20px;">
    Nagpur Air Quality
  </h2>

  <p id="air-quality-status">Loading air quality...</p>

  <button
    id="refresh-air-quality"
    type="button"
    style="
      padding: 10px 16px;
      border: 0;
      border-radius: 8px;
      cursor: pointer;
      margin-top: 12px;
      font-weight: 600;
    "
  >
    Refresh Air Quality
  </button>
`;

// Add both cards to the same container.
cardsContainer.append(weatherCard, airQualityCard);

// ----------------------------------------
// GEMINI AI INSIGHTS CARD
// ----------------------------------------

const insightsCard = document.createElement('section');

insightsCard.style.cssText = `
  margin: 24px 0;
  padding: 24px 28px;
  border: 1px solid rgba(255,255,255,0.2);
  border-radius: 14px;
  background: rgba(255,255,255,0.08);
  color: #ffffff;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  overflow-wrap: anywhere;
`;

insightsCard.innerHTML = `
  <h2 style="margin:0 0 12px;font-size:20px;">
    Gemini AI Insights
  </h2>

  <div id="ai-insights-status" aria-live="polite">
    Generate an AI summary of Nagpur's weather,
    air quality and approaching asteroids.
  </div>

  <button
    id="generate-insights"
    type="button"
    style="
      padding: 10px 16px;
      border: 0;
      border-radius: 8px;
      cursor: pointer;
      margin-top: 12px;
      font-weight: 600;
    "
  >
    Generate AI Insights
  </button>
`;

//airQualityCard.insertAdjacentElement('afterend', insightsCard);
// chart[1].insertAdjacentElement('afterend', insightsCard);

const nasaFooter = document.querySelector('main footer');
nasaFooter.insertAdjacentElement('afterend', insightsCard);

// ----------------------------------------
// FORMAT GEMINI MARKDOWN SAFELY
// ----------------------------------------

function renderGeminiMarkdown(container, markdown) {
  container.replaceChildren();

  const lines = String(markdown || '')
    .replace(/\r/g, '')
    .split('\n');

  function addFormattedText(element, text) {
    const parts = text.split(/(\*\*.*?\*\*)/g);

    parts.forEach((part) => {
      if (
        part.startsWith('**') &&
        part.endsWith('**') &&
        part.length >= 4
      ) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        element.appendChild(strong);
      } else {
        element.appendChild(
          document.createTextNode(part)
        );
      }
    });
  }

  lines.forEach((line) => {
    const trimmed = line.trim();

    if (!trimmed) return;

    const heading = trimmed.match(/^#{1,3}\s+(.+)$/);

    if (heading) {
      const h3 = document.createElement('h3');

      h3.style.cssText = `
        margin: 18px 0 8px;
        font-size: 17px;
        color: #ffffff;
      `;

      addFormattedText(h3, heading[1]);
      container.appendChild(h3);
      return;
    }

    const bullet = trimmed.match(/^[-*]\s+(.+)$/);

    if (bullet) {
      const p = document.createElement('p');

      p.style.cssText = `
        margin: 6px 0;
        line-height: 1.7;
      `;

      p.textContent = '• ';
      addFormattedText(p, bullet[1]);

      container.appendChild(p);
      return;
    }

    const paragraph = document.createElement('p');

 paragraph.style.cssText = `
  line-height: 1.8;
  margin: 12px 0;
  font-size: 15px;
  color: #e6edf7;
  overflow-wrap: anywhere;
`;

    addFormattedText(paragraph, trimmed);
    container.appendChild(paragraph);
  });
}

// ----------------------------------------
// GENERATE GEMINI INSIGHTS
// ----------------------------------------

async function loadInsights() {
  const status = document.getElementById('ai-insights-status');
  const button = document.getElementById('generate-insights');

  status.textContent =
    'Gemini is analyzing your dashboard data...';

  button.disabled = true;
  button.textContent = 'Generating...';

  try {
    const weatherResponse = await fetch(
      '/api/weather?city=Nagpur',
      { cache: 'no-store' }
    );

    const airResponse = await fetch(
      '/api/air-quality',
      { cache: 'no-store' }
    );

    const asteroidResponse = await fetch(
      `/api/asteroids?date=${encodeURIComponent(dayInput.value)}`,
      { cache: 'no-store' }
    );

    const [weather, airQuality, asteroidData] =
      await Promise.all([
        weatherResponse.json(),
        airResponse.json(),
        asteroidResponse.json()
      ]);

    if (
      !weatherResponse.ok ||
      !airResponse.ok ||
      !asteroidResponse.ok
    ) {
      throw new Error(
        'Unable to retrieve all dashboard data.'
      );
    }

    const asteroids =
      asteroidData.near_earth_objects?.[dayInput.value] || [];

    const response = await fetch('/api/insights', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        weather,
        airQuality,
        asteroids
      })
    });

    const data = await response.json();

    // Record Gemini request for Request Inspector.
    seenRequests.push({
      method: 'POST',
      path: '/api/insights',
      status: response.status,
      text: JSON.stringify(data),
      headers: {
        'content-type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(
        data.error || 'Gemini request failed.'
      );
    }

    // Display formatted Gemini response.
renderGeminiMarkdown(status, data.insight);

// Show warning if Gemini reached its output limit.
if (data.truncated) {
  const warning = document.createElement('p');

  warning.style.cssText = `
    margin-top: 18px;
    padding: 12px;
    border-radius: 8px;
    background: rgba(255,180,0,0.12);
    color: #ffd580;
    font-size: 13px;
  `;

  warning.textContent =
    'Note: Gemini reached its output limit. Some sections may be incomplete.';

  status.appendChild(warning);
}

  } catch (error) {
    console.error('Gemini error:', error);

    status.textContent =
      error.message || 'Unable to generate AI insights.';

  } finally {
    button.disabled = false;
    button.textContent = 'Generate AI Insights';
  }
}

document
  .getElementById('generate-insights')
  .addEventListener('click', loadInsights);

// ----------------------------------------
// LOAD CURRENT WEATHER
// ----------------------------------------

async function loadWeather() {
  const status = document.getElementById('weather-status');
  const refreshButton =
    document.getElementById('refresh-weather');

  status.textContent =
    'Loading latest Nagpur weather...';

  refreshButton.disabled = true;
  refreshButton.textContent = 'Refreshing...';

  const url = '/api/weather?city=Nagpur';

  try {
    const res = await fetch(url, {
      cache: 'no-store'
    });

    const data = await res.json();

    // Record request for Request Inspector.
    seenRequests.push({
      method: 'GET',
      path: url,
      status: res.status,
      text: JSON.stringify(data),
      headers: {
        'content-type': 'application/json'
      }
    });

    if (!res.ok) {
      status.textContent =
        data.error || 'Unable to load weather.';
      return;
    }

    status.replaceChildren();

    const temperature = document.createElement('div');

    temperature.style.cssText = `
      font-size: 38px;
      font-weight: 700;
      margin: 8px 0;
    `;

    temperature.textContent =
      `${data.temperature_c}°C`;

    const condition = document.createElement('p');

    condition.style.cssText = `
      font-size: 17px;
      margin: 4px 0 16px;
    `;

    condition.textContent = data.condition;

    const details = document.createElement('p');

    details.style.cssText = `
      font-size: 14px;
      line-height: 1.8;
      margin: 0;
      color: #c6d8ed;
    `;

    details.textContent =
      `Feels like ${data.feels_like_c}°C · ` +
      `Humidity ${data.humidity}% · ` +
      `Wind ${data.wind_kph} km/h`;

    const location = document.createElement('p');

    location.style.cssText = `
      margin: 12px 0 0;
      font-size: 13px;
    `;

    location.textContent =
      `${data.location}, ${data.country}`;

    const updated = document.createElement('p');

    updated.style.cssText = `
      margin: 10px 0 0;
      font-size: 12px;
      color: #c6d8ed;
    `;

    updated.textContent =
      `Weather observation updated: ${
        data.observation_updated || 'Time unavailable'
      }`;

    status.append(
      temperature,
      condition,
      details,
      location,
      updated
    );

  } catch (error) {
    console.error('Weather loading error:', error);

    status.textContent =
      'Unable to connect to the weather service.';

  } finally {
    refreshButton.disabled = false;
    refreshButton.textContent = 'Refresh Weather';
  }
}

// Refresh weather button.
document
  .getElementById('refresh-weather')
  .addEventListener('click', loadWeather);

// ----------------------------------------
// LOAD AIR QUALITY
// ----------------------------------------

async function loadAirQuality() {
  const status =
    document.getElementById('air-quality-status');

  const refreshButton =
    document.getElementById('refresh-air-quality');

  status.textContent =
    'Loading latest Nagpur air quality...';

  refreshButton.disabled = true;
  refreshButton.textContent = 'Refreshing...';

  const url = '/api/air-quality';

  try {
    const res = await fetch(url, {
      cache: 'no-store'
    });

    const data = await res.json();

    seenRequests.push({
      method: 'GET',
      path: url,
      status: res.status,
      text: JSON.stringify(data),
      headers: {
        'content-type': 'application/json'
      }
    });

    if (!res.ok) {
      status.textContent =
        data.error || 'Unable to load air quality.';
      return;
    }

    status.replaceChildren();

    const aqi = document.createElement('div');

    aqi.style.cssText = `
      font-size: 38px;
      font-weight: 700;
      margin: 8px 0;
    `;

    aqi.textContent =
      `AQI: ${data.aqi_us ?? 'Unavailable'}`;

    const pollutant = document.createElement('p');

    const pollutantNames = {
      p2: 'PM2.5',
      p1: 'PM10',
      o3: 'Ozone',
      n2: 'Nitrogen dioxide',
      s2: 'Sulfur dioxide',
      co: 'Carbon monoxide'
    };

    pollutant.textContent =
      `Main pollutant: ${
        pollutantNames[data.main_pollutant] ||
        data.main_pollutant ||
        'Unavailable'
      }`;

    const details = document.createElement('p');

    details.style.cssText = `
      font-size: 14px;
      line-height: 1.8;
      color: #c6d8ed;
    `;

    details.textContent =
      `Temperature: ${data.temperature_c ?? 'N/A'}°C · ` +
      `Humidity: ${data.humidity ?? 'N/A'}% · ` +
      `Wind: ${data.wind_speed_m_s ?? 'N/A'} m/s`;

    const location = document.createElement('p');

    location.textContent =
      `${data.city}, ${data.state}, ${data.country}`;

    const updated = document.createElement('p');

    updated.style.cssText = `
      font-size: 12px;
      color: #c6d8ed;
    `;

    updated.textContent =
      `Observation time: ${data.observed_at || 'Unavailable'}`;

    status.append(
      aqi,
      pollutant,
      details,
      location,
      updated
    );

  } catch (error) {
    console.error('Air quality loading error:', error);

    status.textContent =
      'Unable to connect to the air quality service.';

  } finally {
    refreshButton.disabled = false;
    refreshButton.textContent = 'Refresh Air Quality';
  }
}

// Refresh air quality button.
document
  .getElementById('refresh-air-quality')
  .addEventListener('click', loadAirQuality);

// ----------------------------------------
// LOAD ASTEROID INFORMATION
// ----------------------------------------

async function show(day) {
  summary.textContent = 'Loading…';

  chart.forEach((el) => {
    el.innerHTML = '';
  });

  try {
    const url =
      `/api/asteroids?date=${encodeURIComponent(day)}`;

    const res = await fetch(url, {
      cache: 'no-store'
    });

    const data = await res.json();

    seenRequests.push({
      method: 'GET',
      path: url,
      status: res.status,
      text: JSON.stringify(data),
      headers: {
        'content-type': 'application/json'
      }
    });

    if (!res.ok) {
      summary.innerHTML =
        `<span class="error">Error: ${
          data.error || 'Unable to load asteroid data.'
        }</span>`;
      return;
    }

    const rocks = (
      data.near_earth_objects?.[day] || []
    ).map((neo) => {
      const pass = neo.close_approach_data?.[0];

      return {
        name: neo.name.replace(/[()]/g, ''),
        metres: Math.round(
          neo.estimated_diameter.meters.estimated_diameter_max
        ),
        lunar: Number(pass.miss_distance.lunar),
        kmh: Math.round(
          Number(pass.relative_velocity.kilometers_per_hour)
        ),
        hazardous: neo.is_potentially_hazardous_asteroid
      };

    }).sort((a, b) => a.lunar - b.lunar);

    drawCloseCalls(day, rocks);

  } catch (error) {
    console.error('Asteroid loading error:', error);

    summary.textContent =
      'Unable to connect to the server. Please try again.';
  }
}

// ----------------------------------------
// INITIALIZE APPLICATION
// ----------------------------------------

const today = new Date().toISOString().slice(0, 10);

dayInput.value = today;

dayInput.addEventListener('change', () => {
  if (dayInput.value) {
    show(dayInput.value);
  }
});

// Load all three APIs when the application opens.
show(today);
loadWeather();
loadAirQuality();
