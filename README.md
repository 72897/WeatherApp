# Weather app (React)

The React version of my weather app: forecast, air quality and practical advice for any city.

## The problem it solves

Weather sites show many numbers and many ads. Most people only want to know what to wear, whether to carry an umbrella and whether the air is fine for a run.

**What users run into**

- Numbers such as UV 8 or AQI 140 mean little without an explanation
- Cities have to be searched again on every visit
- Weather apps stop working when the API key in their code expires

## Features

- Current weather, the next hours and a seven-day forecast
- Air quality and UV index
- Wind direction, and how tomorrow compares with today
- When rain starts or stops, and how humid the air really feels
- Warmest and wettest day of the week
- Your most important city opens first
- Plain advice, such as taking an umbrella or using sunscreen
- The best hours of the day to be outside
- Search with suggestions, saved cities and "use my location"
- The last known weather stays visible without a connection
- Celsius or Fahrenheit

## Built with

- React 19 and Vite
- [Open-Meteo](https://open-meteo.com) for weather, air quality and city search. It needs no API key
- Vitest

## How to run it

1. Install [Node.js](https://nodejs.org) 22 or newer.

2. On this page, click the green **Code** button, then **Download ZIP**. Extract the ZIP file.

3. Open the extracted folder. On Windows, click the address bar, type `cmd` and press Enter. A black window opens in this folder.

4. Install the libraries. This is needed only once.

   ```bash
   npm install
   ```

5. Start the app.

   ```bash
   npm start
   ```

6. Open http://localhost:3000 in your browser.

To stop the app, press Ctrl + C in the black window.

| Command | What it does |
| --- | --- |
| `npm start` | Development server |
| `npm run build` | Production build in `build/` |
| `npm test` | Unit tests |

## Author

Kunal Singh, [github.com/72897](https://github.com/72897)
