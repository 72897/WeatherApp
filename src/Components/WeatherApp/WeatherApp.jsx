import React, { useCallback, useEffect, useRef, useState } from "react";
import { advice, airQuality, bestTime, cityAt, comfort, dayLength, dayName, describe, loadWeather, moveFirst, rainText, searchCities, tomorrowText, toSpeed, toTemp, uvLevel, weekSummary, windFrom } from "../../weather";
import "./WeatherApp.css";

const LONDON = { id: "51.50853,-0.12574", name: "London", region: "England, United Kingdom", lat: 51.50853, lon: -0.12574 };
const MAX_COMPARE = 4;

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const Stat = ({ label, value, color }) => (
  <div className="stat">
    <small>{label}</small>
    <strong style={{ color }}>{value}</strong>
  </div>
);

const WeatherApp = () => {
  const [cities, setCities] = useState(() => read("weatherCities", [LONDON]));
  const [activeId, setActiveId] = useState(() => cities[0]?.id);
  const [weather, setWeather] = useState({}); // city id -> { data } or { error }
  const [metric, setMetric] = useState(() => read("weatherMetric", true));
  const [text, setText] = useState("");
  const [matches, setMatches] = useState([]);
  const [error, setError] = useState("");
  const latestSearch = useRef(0);

  useEffect(() => localStorage.setItem("weatherCities", JSON.stringify(cities)), [cities]);
  useEffect(() => localStorage.setItem("weatherMetric", JSON.stringify(metric)), [metric]);

  const load = useCallback(async (city) => {
    try {
      const data = await loadWeather(city);
      const saved = { ...read("weatherCache", {}), [city.id]: { data, at: Date.now() } };
      localStorage.setItem("weatherCache", JSON.stringify(Object.fromEntries(Object.entries(saved).slice(-10))));
      setWeather((all) => ({ ...all, [city.id]: { data } }));
    } catch (err) {
      const last = read("weatherCache", {})[city.id];
      setWeather((all) => ({ ...all, [city.id]: last ? { data: last.data, savedAt: last.at } : { error: err.message } }));
    }
  }, []);

  useEffect(() => {
    cities.forEach(load);
    // Only the cities saved from the last visit; new ones are loaded when added
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setInterval(() => !document.hidden && cities.forEach(load), 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, [cities, load]);

  // Suggestions while typing
  useEffect(() => {
    const id = ++latestSearch.current;
    if (text.trim().length < 2) {
      setMatches([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      const found = await searchCities(text.trim()).catch(() => []);
      if (id === latestSearch.current) setMatches(found);
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  const addCity = (city) => {
    setText("");
    setMatches([]);
    setError("");
    setActiveId(city.id);
    if (cities.some((item) => item.id === city.id)) return;
    // The oldest city makes room when the comparison is full
    setCities((all) => [...all, city].slice(-MAX_COMPARE));
    load(city);
  };

  const search = async (event) => {
    event.preventDefault();
    if (!text.trim()) return;
    latestSearch.current++;
    try {
      const [first] = await searchCities(text.trim());
      if (first) addCity(first);
      else setError(`No city called "${text.trim()}" was found`);
    } catch (err) {
      setError(err.message);
    }
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setError("This browser cannot share your location");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => addCity(await cityAt(coords.latitude, coords.longitude)),
      () => setError("Location access was denied")
    );
  };

  const removeCity = (id) => {
    const rest = cities.filter((city) => city.id !== id);
    setCities(rest);
    if (id === activeId) setActiveId(rest[0]?.id);
  };

  const active = cities.find((city) => city.id === activeId);
  const entry = weather[activeId];
  const data = entry?.data;
  const air = airQuality(data?.aqi);

  return (
    <main className="weather">
      <header>
        <h1>Weather</h1>
        <button type="button" onClick={() => setMetric(!metric)}>
          {metric ? "Show °F" : "Show °C"}
        </button>
      </header>

      <form onSubmit={search} role="search">
        <input type="search" placeholder="Search" aria-label="City" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit">Add city</button>
        <button type="button" onClick={locate}>
          My location
        </button>
      </form>
      {matches.length > 0 && (
        <ul className="matches">
          {matches.map((city) => (
            <li key={city.id}>
              <button type="button" onClick={() => addCity(city)}>
                {city.name}, {city.region}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}

      <section className="compare" aria-label="Compare cities">
        {cities.map((city) => {
          const now = weather[city.id]?.data?.current;
          return (
            <div key={city.id} className={`city ${city.id === activeId ? "active" : ""}`}>
              <button type="button" className="pick" onClick={() => setActiveId(city.id)}>
                <span>{city.name}</span>
                <strong>{now ? `${describe(now.code, now.isDay).icon} ${toTemp(now.temp, metric)}` : "..."}</strong>
              </button>
              <button type="button" className="remove" aria-label={`Remove ${city.name}`} onClick={() => removeCity(city.id)}>
                ×
              </button>
            </div>
          );
        })}
      </section>

      {!active && <p className="empty">Search for a city to begin.</p>}
      {active && !entry && <p className="empty">Loading...</p>}
      {entry?.savedAt && (
        <p role="status">
          Could not load new data. This is the weather from {new Date(entry.savedAt).toLocaleString()}.{" "}
          <button type="button" onClick={() => load(active)}>
            Load again
          </button>
        </p>
      )}
      {entry?.error && (
        <p role="alert">
          {entry.error}{" "}
          <button type="button" onClick={() => load(active)}>
            Try again
          </button>
        </p>
      )}

      {active && data && (
        <>
          <section className="now">
            <div>
              <h2>{active.name}</h2>
              <p>{active.region}</p>
              {cities[0].id !== active.id && (
                <button type="button" onClick={() => setCities((all) => moveFirst(all, active.id))}>
                  Open this city first
                </button>
              )}
              <p className="temp">{toTemp(data.current.temp, metric)}</p>
              <p>
                {describe(data.current.code).label}, feels like {toTemp(data.current.feels, metric)}
              </p>
              <p>{tomorrowText(data.days, metric)}</p>
              <p>{rainText(data.hours)}</p>
            </div>
            <span className="big-icon">{describe(data.current.code, data.current.isDay).icon}</span>
          </section>

          <ul className="tips">
            {advice({ hours: data.hours, uv: data.days[0].uv, aqi: data.aqi }).map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
            {bestTime(data.hours) && <li>{bestTime(data.hours)}</li>}
          </ul>

          <section className="stats">
            <Stat label="Humidity" value={`${data.current.humidity}%, ${comfort(data.current.temp, data.current.humidity)}`} />
            <Stat label="Wind" value={`${toSpeed(data.current.wind, metric)}${windFrom(data.current.windFrom)}`} />
            <Stat label="Pressure" value={`${Math.round(data.current.pressure)} hPa`} />
            <Stat label="Air quality" value={air ? `${air.value} · ${air.label}` : "-"} color={air?.color} />
            <Stat label="UV index" value={uvLevel(data.days[0].uv)} />
            <Stat label="Sunrise" value={data.days[0].sunrise.slice(11)} />
            <Stat label="Sunset" value={data.days[0].sunset.slice(11)} />
            <Stat label="Daylight" value={dayLength(data.days[0].sunrise, data.days[0].sunset)} />
          </section>

          <section className="hours" aria-label="Next 24 hours">
            {data.hours.map((hour, i) => (
              <div key={hour.time}>
                <small>{i ? hour.time.slice(11) : "Now"}</small>
                <span>{describe(hour.code, hour.isDay).icon}</span>
                <strong>{toTemp(hour.temp, metric)}</strong>
                <small>{hour.rain}%</small>
              </div>
            ))}
          </section>

          <p>{weekSummary(data.days, metric)}</p>
          <section className="days" aria-label="7 day forecast">
            {data.days.map((day, i) => (
              <div key={day.date}>
                <span>{dayName(day.date, i)}</span>
                <span title={describe(day.code).label}>{describe(day.code).icon}</span>
                <small>{day.rain}% rain</small>
                <strong>
                  {toTemp(day.min, metric)} / {toTemp(day.max, metric)}
                </strong>
              </div>
            ))}
          </section>
          <footer>
            Data by <a href="https://open-meteo.com/">Open-Meteo.com</a>
          </footer>
        </>
      )}
    </main>
  );
};

export default WeatherApp;
