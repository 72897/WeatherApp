// WMO weather codes used by Open-Meteo: https://open-meteo.com/en/docs
const CODES = {
  0: ["Clear sky", "☀️"], 1: ["Mainly clear", "🌤️"], 2: ["Partly cloudy", "⛅"], 3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"], 48: ["Icy fog", "🌫️"],
  51: ["Light drizzle", "🌦️"], 53: ["Drizzle", "🌦️"], 55: ["Heavy drizzle", "🌦️"],
  56: ["Freezing drizzle", "🌧️"], 57: ["Heavy freezing drizzle", "🌧️"],
  61: ["Light rain", "🌧️"], 63: ["Rain", "🌧️"], 65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"], 67: ["Heavy freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"], 73: ["Snow", "🌨️"], 75: ["Heavy snow", "❄️"], 77: ["Snow grains", "🌨️"],
  80: ["Light showers", "🌦️"], 81: ["Showers", "🌧️"], 82: ["Violent showers", "⛈️"],
  85: ["Snow showers", "🌨️"], 86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"], 96: ["Thunderstorm with hail", "⛈️"], 99: ["Severe thunderstorm", "⛈️"],
};

export function describe(code, isDay = true) {
  const [label, icon] = CODES[code] || ["Unknown", "❔"];
  return { label, icon: !isDay && code <= 1 ? "🌙" : icon };
}

// US air quality index bands
export function airQuality(aqi) {
  if (aqi == null) return null;
  const bands = [[50, "Good", "#4caf50"], [100, "Moderate", "#ffeb3b"], [150, "Unhealthy for sensitive groups", "#ff9800"], [200, "Unhealthy", "#f44336"], [300, "Very unhealthy", "#ab47bc"], [Infinity, "Hazardous", "#8d3b4a"]];
  const [, label, color] = bands.find(([max]) => aqi <= max);
  return { value: Math.round(aqi), label, color };
}

// Short, practical suggestions from the next 12 hours (metric values)
export function advice({ hours, uv, aqi }) {
  const tips = [];
  const next = hours.slice(0, 12);
  const wet = next.find((hour) => hour.rain >= 50);
  if (wet) tips.push(`Take an umbrella: rain is likely around ${wet.time.slice(11, 16)}.`);
  if (next.some((hour) => hour.feels >= 38)) tips.push("Dangerous heat ahead. Drink water and avoid the midday sun.");
  if (next.some((hour) => hour.feels <= 5)) tips.push("It will feel close to freezing. Dress warmly.");
  if (next.some((hour) => hour.wind >= 40)) tips.push("Strong wind expected.");
  if (uv >= 6) tips.push("High UV today. Use sunscreen.");
  if (aqi > 100) tips.push("Air quality is poor. Limit long outdoor exercise.");
  return tips;
}

async function getJson(url) {
  const response = await fetch(url);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.reason || "The weather service did not answer");
  return data;
}

export async function searchCities(name) {
  const data = await getJson(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&name=${encodeURIComponent(name)}`);
  return (data.results || []).map((city) => ({
    id: `${city.latitude},${city.longitude}`,
    name: city.name,
    region: [city.admin1, city.country].filter(Boolean).join(", "),
    lat: city.latitude,
    lon: city.longitude,
  }));
}

export async function cityAt(lat, lon) {
  const data = await getJson(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`).catch(() => ({}));
  return { id: `${lat},${lon}`, name: data.city || data.locality || "Your location", region: [data.principalSubdivision, data.countryName].filter(Boolean).join(", "), lat, lon };
}

// Everything is requested in metric units and converted only for display
export async function loadWeather({ lat, lon }) {
  const place = `latitude=${lat}&longitude=${lon}&timezone=auto`;
  const [forecast, air] = await Promise.all([
    getJson(
      `https://api.open-meteo.com/v1/forecast?${place}&forecast_days=7` +
        "&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m" +
        "&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m,is_day" +
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max"
    ),
    // Air quality is a bonus: the page still works without it
    getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${place}&current=us_aqi`).catch(() => null),
  ]);
  const { current, hourly, daily } = forecast;
  const from = Math.max(0, hourly.time.findIndex((time) => time >= current.time.slice(0, 13)));
  return {
    current: {
      temp: current.temperature_2m,
      feels: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      wind: current.wind_speed_10m,
      windFrom: current.wind_direction_10m,
      clouds: current.cloud_cover,
      pressure: current.pressure_msl,
      code: current.weather_code,
      isDay: Boolean(current.is_day),
      time: current.time,
    },
    hours: hourly.time.slice(from, from + 24).map((time, i) => ({
      time,
      temp: hourly.temperature_2m[from + i],
      feels: hourly.apparent_temperature[from + i],
      rain: hourly.precipitation_probability[from + i] ?? 0,
      wind: hourly.wind_speed_10m[from + i],
      code: hourly.weather_code[from + i],
      isDay: Boolean(hourly.is_day[from + i]),
    })),
    days: daily.time.map((date, i) => ({
      date,
      code: daily.weather_code[i],
      max: daily.temperature_2m_max[i],
      min: daily.temperature_2m_min[i],
      rain: daily.precipitation_probability_max[i] ?? 0,
      uv: daily.uv_index_max[i],
      sunrise: daily.sunrise[i],
      sunset: daily.sunset[i],
    })),
    aqi: air?.current?.us_aqi ?? null,
  };
}

export const toTemp = (celsius, metric) => `${Math.round(metric ? celsius : celsius * 1.8 + 32)}°`;
export const toSpeed = (kmh, metric) => (metric ? `${Math.round(kmh)} km/h` : `${Math.round(kmh / 1.609344)} mph`);
export const dayName = (date, index) =>
  index === 0 ? "Today" : new Date(`${date}T12:00:00Z`).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" });

/** WHO names for the UV index */
export function uvLevel(uv) {
  if (uv == null) return "-";
  const value = Math.round(uv);
  const [, label] = [[3, "Low"], [6, "Moderate"], [8, "High"], [11, "Very high"], [Infinity, "Extreme"]].find(([limit]) => value < limit);
  return `${value} · ${label}`;
}

export const windFrom = (degrees) =>
  degrees == null ? "" : ` from ${["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(degrees / 45) % 8]}`;

export function tomorrowText([today, tomorrow] = [], metric = true) {
  if (!tomorrow) return "";
  const change = Math.round((tomorrow.max - today.max) * (metric ? 1 : 1.8));
  if (Math.abs(change) < 2) return "Tomorrow will be about as warm as today.";
  return `Tomorrow will be ${Math.abs(change)}° ${change > 0 ? "warmer" : "colder"} than today.`;
}

/** Both times are local times of the city, so they are compared as if they were UTC. */
export function dayLength(sunrise, sunset) {
  const minutes = Math.round((Date.parse(`${sunset}Z`) - Date.parse(`${sunrise}Z`)) / 60000);
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** The longest dry, mild and calm stretch of daylight in the next 24 hours, at least two hours long. */
export function bestTime(hours) {
  let best = [];
  let run = [];
  for (const hour of hours) {
    const nice = hour.isDay && hour.rain < 30 && hour.wind < 30 && hour.feels >= 10 && hour.feels <= 32;
    run = nice ? [...run, hour] : [];
    if (run.length > best.length) best = run;
  }
  if (best.length < 2) return "";
  const end = (Number(best.at(-1).time.slice(11, 13)) + 1) % 24;
  return `Best time to be outside: ${best[0].time.slice(11, 16)} to ${String(end).padStart(2, "0")}:00.`;
}

/** Humidity alone says little: 80% is fine at 10 degrees and sticky at 30. The dew point covers both. */
export function comfort(temp, humidity) {
  const g = Math.log(humidity / 100) + (17.62 * temp) / (243.12 + temp);
  const dewPoint = (243.12 * g) / (17.62 - g);
  return dewPoint < 10 ? "dry" : dewPoint < 16 ? "pleasant" : dewPoint < 21 ? "humid" : "sticky";
}

export function rainText(hours) {
  const first = hours.findIndex((hour) => hour.rain >= 50);
  if (first === -1) return "No rain expected in the next 24 hours.";
  if (first > 0) return `Dry until about ${hours[first].time.slice(11, 16)}.`;
  const stop = hours.find((hour) => hour.rain < 50);
  return stop ? `The rain should stop around ${stop.time.slice(11, 16)}.` : "Rain is likely all day.";
}

export function weekSummary(days, metric = true) {
  if (days.length < 2) return "";
  const top = (key) => days.reduce((best, day, i) => (day[key] > days[best][key] ? i : best), 0);
  const [warm, wet] = [top("max"), top("rain")];
  const rain = days[wet].rain ? `Rain is most likely: ${dayName(days[wet].date, wet)} (${days[wet].rain}%).` : "No rain in sight.";
  return `Warmest: ${dayName(days[warm].date, warm)} (${toTemp(days[warm].max, metric)}). ${rain}`;
}

export const moveFirst = (cities, id) => cities.toSorted((a, b) => Number(b.id === id) - Number(a.id === id));
