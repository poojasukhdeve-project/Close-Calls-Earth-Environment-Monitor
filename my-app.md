# My app

## What it does

Close Calls is a web application that helps people explore asteroids passing near Earth on a selected date. Visitors can view asteroid names, estimated sizes, distances from Earth, and travel speeds, along with current weather conditions in Nagpur.

## The APIs it uses

### 1. NASA Near Earth Object (NEO) API

- **Endpoint:** `https://api.nasa.gov/neo/rest/v1/feed`
- **Purpose:** Retrieves asteroids approaching Earth for a selected date.
- **Request parameters:** `start_date`, `end_date`, and `api_key`.
- **API key:** `NASA_KEY`, stored securely in `.env.local`.
- **Data used:** Asteroid names, estimated diameter, miss distance, relative velocity, and potentially hazardous status.

### 2. WeatherAPI

- **Endpoint:** `https://api.weatherapi.com/v1/current.json`
- **Purpose:** Retrieves current weather conditions for Nagpur.
- **Request parameters:** `q` (city) and `key`.
- **API key:** `WEATHER_KEY`, stored securely in `.env.local`.
- **Data used:** Location, country, current temperature, weather condition, humidity, wind speed, feels-like temperature, and observation time.

## What crosses to the browser

### 1. Asteroid endpoint

- **Address:** `/api/asteroids?date=YYYY-MM-DD`
- **Method:** GET
- **Page sends:** The selected date.
- **Server sends to NASA:** The selected date and NASA API key.
- **Browser receives:** Only the selected asteroid fields: name, estimated diameter, lunar miss distance, relative velocity, and potentially hazardous status.
- **Error handling:** Invalid dates return HTTP 400. Missing API keys return HTTP 500. NASA API failures return HTTP 502. The page displays a helpful error message.

### 2. Weather endpoint

- **Address:** `/api/weather?city=Nagpur`
- **Method:** GET
- **Page sends:** The city name.
- **Server sends to WeatherAPI:** The city name and WeatherAPI key.
- **Browser receives:** Location, country, temperature, weather condition, humidity, wind speed, feels-like temperature, observation update time, and local time.
- **Error handling:** Missing API keys return HTTP 500. Weather API failures return HTTP 502. Unexpected server errors return HTTP 500. The page displays an error message if weather cannot be loaded.

### API key security

Both API keys are stored in the server-side `.env.local` file. The browser communicates with our backend endpoints and never receives the actual API keys.

## How it looks

A dark navy-themed dashboard with:
- A large Close Calls heading.
- A date picker for selecting asteroid observation dates.
- A visual representation of asteroids passing Earth.
- A list of asteroid distances, sizes, and speeds.
- A current weather card for Nagpur.
- A Request Inspector to monitor API requests and check for exposed keys.