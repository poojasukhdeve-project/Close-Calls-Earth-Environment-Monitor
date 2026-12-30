# 🌍 Close Calls – Earth & Environment Monitor

An interactive dashboard combining near-Earth asteroid tracking and environmental monitoring. Close Calls brings together NASA asteroid data, real-time weather information, air-quality monitoring, and AI-powered insights in one place.

🔗 **Live Demo:** https://close-calls-earth-environment-monit.vercel.app/

💻 **GitHub Repository:** https://github.com/poojasukhdeve-project/Close-Calls-Earth-Environment-Monitor

---

## 🚀 Project Overview

Close Calls is designed to make space and environmental data easier to explore and understand.

The dashboard allows users to:

- Explore asteroids approaching Earth using NASA's Near-Earth Object API.
- View asteroid details, including estimated diameter, velocity, lunar distance, and potentially hazardous classification.
- Monitor current weather conditions in Nagpur, Maharashtra.
- View local air-quality information and the AQI.
- Generate AI-powered environmental and asteroid summaries using Google Gemini.
- Inspect API requests through a built-in Request Inspector.
- Check for potential API key exposure using an API Leak Checker.

## ✨ Key Features

### ☄️ Near-Earth Asteroid Monitoring
- Date-based asteroid search.
- Asteroid close-approach information.
- Estimated asteroid diameter and velocity.
- Distance displayed in lunar distances.
- Potentially hazardous asteroid identification.

### 🌦️ Weather Monitoring
- Current temperature and weather conditions.
- Humidity and wind speed.
- Feels-like temperature.
- Weather observation timestamp.

### 🌫️ Air Quality Monitoring
- Air Quality Index (AQI).
- Main pollutant information.
- Temperature, humidity, and wind information.
- Air-quality observation timestamp.

### 🤖 Gemini AI Insights
- AI-generated environmental summaries.
- Asteroid close-approach explanations.
- Weather and air-quality analysis.
- Practical daily recommendations.

*Note: AI insight generation depends on Google Gemini API availability and usage quotas. Free-tier quota limits may temporarily prevent new reports from being generated.*

### 🔍 API Monitoring and Security
- Request Inspector for monitoring API activity.
- API Leak Checker for identifying potential exposed secrets.
- API keys stored in environment variables rather than frontend code.

## 🛠️ Technologies Used

| Category | Technologies |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | JavaScript, Node.js |
| Space Data | NASA NEO API |
| Weather Data | WeatherAPI |
| Air Quality | IQAir API |
| AI Integration | Google Gemini API |
| Deployment | Vercel |
| Version Control | Git and GitHub |

## 📁 Project Structure

```text
Close-Calls-Earth-Environment-Monitor/
│
├── api/
│   ├── asteroids.js
│   ├── weather.js
│   ├── air-quality.js
│   ├── insights.js
│   └── leak-check.js
│
├── lib/
│   ├── cache.js
│   ├── rate-limit.js
│   └── trace.js
│
├── public/
│   ├── index.html
│   ├── app.js
│   ├── inspector.js
│   ├── sky.js
│   └── style.css
│
├── .env.example
├── .gitignore
├── dev.js
├── package.json
├── vercel.json
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/poojasukhdeve-project/Close-Calls-Earth-Environment-Monitor.git
```

### 2. Navigate to the project directory

```bash
cd Close-Calls-Earth-Environment-Monitor
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env.local` file in the project root directory.

Add your API keys:

```env
NASA_KEY=your_nasa_api_key
WEATHER_KEY=your_weatherapi_key
IQAIR_KEY=your_iqair_api_key
GEMINI_KEY=your_gemini_api_key
```

**Important:** Never commit `.env.local` or expose API keys in frontend code.

### 5. Start the local development server

```bash
npm run dev
```

Open your browser:

```text
http://localhost:3000
```

## 🔑 API Integrations

| API | Purpose |
|---|---|
| NASA NEO API | Near-Earth asteroid information |
| WeatherAPI | Current weather information |
| IQAir API | Local air-quality information |
| Google Gemini API | AI-generated insights |

## 🌐 Deployment

The project is deployed using Vercel.

To deploy your own version:

1. Import the GitHub repository into Vercel.
2. Configure the required environment variables.
3. Deploy the project.
4. Test the API endpoints and dashboard functionality.

## 🔒 Security Considerations

- API keys are stored in environment variables.
- Sensitive environment files are excluded using `.gitignore`.
- Backend API routes handle external API requests.
- Request Inspector helps monitor API activity.
- API Leak Checker helps identify potential secret exposure.

## 🎯 Project Goals

The main goal of Close Calls is to demonstrate how multiple public APIs can be integrated into a single interactive application to make scientific and environmental information accessible and understandable.

## 👩‍💻 Author

**Pooja Sukhdeve**

MS in Computer Science  
Boston University

GitHub: https://github.com/poojasukhdeve-project

---

*Built with curiosity about space, technology, and our environment.* 🌍
