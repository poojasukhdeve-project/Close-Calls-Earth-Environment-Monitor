# Free APIs to start from

Nine APIs in three groups. Each one has a free plan with a key, and none asks for a card. Mix any of them, or bring any other API you like. Free plans change, so check the numbers on each sign-up page.

Every key goes in `.env.local` on your computer, and later in your Vercel project's Environment Variables. Never put one in `public/`.

## The world right now

| API | What you get | Key goes in | Free plan | Get a key |
|---|---|---|---|---|
| **NASA** (`NASA_KEY`) | Asteroids passing Earth on any day, the Astronomy Picture of the Day (back to 1995), solar flares and storms (DONKI), photos of the whole Earth (EPIC) | query `api_key=` | About 1,000 requests an hour, shared across NASA's APIs | [api.nasa.gov](https://api.nasa.gov) |
| **WeatherAPI.com** (`WEATHER_KEY`) | Current weather, a short forecast, sunrise, sunset and moon phase, for any city | query `key=` | A monthly allowance of calls. Check how many forecast and history days the free plan covers. | [weatherapi.com/signup.aspx](https://www.weatherapi.com/signup.aspx) |
| **World Air Quality Index** (`WAQI_TOKEN`) | Live air quality for thousands of cities and stations | query `token=` | Free for non-commercial use, with a per-minute limit. Credit the WAQI project on your page. | [aqicn.org/data-platform/token](https://aqicn.org/data-platform/token/) |

## Culture and memory

| API | What you get | Key goes in | Free plan | Get a key |
|---|---|---|---|---|
| **The New York Times** (`NYT_KEY`) | Every article from any month back to 1851 (Archive), today's top stories, bestseller lists | query `api-key=` | Free, with a daily and per-minute limit (about 500 a day). An Archive reply is a whole month, often many MB, so your server has to pick out what your page needs. Credit "Data provided by The New York Times". | [developer.nytimes.com](https://developer.nytimes.com/get-started) (create an app, then turn on the APIs you want) |
| **TMDB** (`TMDB_KEY`) | Films and TV: what came out when, what's trending, posters, cast | query `api_key=` | Free for non-commercial use. Show TMDB's logo or credit line. | [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api) (needs a free account) |
| **Last.fm** (`LASTFM_KEY`) | Top tracks by country or by tag (like "rainy day"), similar artists, anyone's public listening history | query `api_key=` | Free for non-commercial use | [last.fm/api/account/create](https://www.last.fm/api/account/create) (needs a free account) |

## Voices and visuals

| API | What you get | Key goes in | Free plan | Get a key |
|---|---|---|---|---|
| **Gemini** (`GEMINI_KEY`) | Text from Google's AI models: a verdict, a story, a character's voice, a summary of your other data | header `x-goog-api-key` | A small daily number of requests, which depends on the model. Google may use what you send on the free plan to improve its products, so send nothing personal. | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| **ElevenLabs** (`ELEVENLABS_KEY`) | Speech in hundreds of voices from any text, returned as an MP3 | header `xi-api-key` | About 10,000 characters of speech a month, non-commercial, crediting elevenlabs.io where you share it | [elevenlabs.io](https://elevenlabs.io) (Settings, then API keys) |
| **Unsplash** (`UNSPLASH_KEY`) | Free photos of almost anything, searchable by word | header `Authorization: Client-ID …` | 50 requests an hour while your app is in demo mode. Credit the photographer and Unsplash. | [unsplash.com/oauth/applications](https://unsplash.com/oauth/applications) |

**Live in the UK, the EU or Switzerland?** Google's terms only allow Gemini's paid plan in apps that people there can use, so pick another AI API for text, like Groq's free plan ([console.groq.com](https://console.groq.com), header `Authorization: Bearer …`).

## Three ideas to get you going

These are starting points. Your own idea is better.

- **Should I ___ today?** Your app answers one question with a yes or no and a reason, from live data and a rule you write. Should I go stargazing tonight? (cloud cover from WeatherAPI.com and the moon phase, with Gemini's verdict read aloud by ElevenLabs.) Should I run outside? (weather and air quality.)
- **The day that ___.** Pick a date that matters to you, like the day you were born or your first concert, and rebuild it as a front page: the NYT headlines from that day, the asteroids that passed Earth, the films that came out that week from TMDB.
- **___ has a mood.** A city you care about becomes a character whose mood comes from its weather, its air and the tone of today's headlines. Gemini gives it a voice and ElevenLabs makes it speak.

## No key needed, but handy alongside

- [Open-Meteo](https://open-meteo.com): weather forecasts, and weather on any day back to 1940
- [Sunrise-Sunset](https://sunrise-sunset.org/api): sunrise and sunset anywhere

These count toward "two APIs". Your app also needs at least one API with a key, because a key is what you're learning to keep secret, and the NASA key you already have counts.
