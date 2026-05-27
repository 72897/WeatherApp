import React, { useEffect, useState } from "react";
import "./WeatherApp.css";

import clear_icon from "../Assets/clear.png";
import cloud_icon from "../Assets/cloud.png";
import drizzle_icon from "../Assets/drizzle.png";
import humidity_icon from "../Assets/humidity.png";
import rain_icon from "../Assets/rain.png";
import search_icon from "../Assets/search.png";
import snow_icon from "../Assets/snow.png";
import wind_icon from "../Assets/wind.png";

// OpenWeather icon codes: https://openweathermap.org/weather-conditions
const ICONS = {
  "01": clear_icon,
  "02": cloud_icon,
  "03": cloud_icon,
  "04": cloud_icon,
  "09": drizzle_icon,
  10: rain_icon,
  11: rain_icon,
  13: snow_icon,
  50: cloud_icon,
};

const WeatherApp = () => {
  const api_key = "1a580cbbe66e3cade619875ef3c93f2f";

  const [city, setCity] = useState("");
  const [weather, setWeather] = useState(null);
  const [error, setError] = useState("");

  const search = async (name) => {
    const query = name.trim();
    if (query === "") return;
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(query)}&units=metric&appid=${api_key}`;
    try {
      const response = await fetch(url);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to load weather");
      }
      setWeather({
        name: data.name,
        temp: Math.round(data.main.temp),
        humidity: data.main.humidity,
        wind: Math.round(data.wind.speed * 3.6), // m/s to km/h
        icon: ICONS[data.weather[0].icon.slice(0, 2)] || cloud_icon,
      });
      setError("");
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    search("London");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="container">
      <div className="top-bar">
        <input
          type="text"
          className="cityInput"
          placeholder="Search"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") search(city);
          }}
        />
        <div
          className="search-icon"
          onClick={() => {
            search(city);
          }}
        >
          <img src={search_icon} alt="" />
        </div>
      </div>
      {error && (
        <p role="alert" style={{ color: "#fff", textAlign: "center" }}>
          {error}
        </p>
      )}
      <div className="weather-image">
        <img src={weather?.icon || cloud_icon} alt="" />
      </div>
      <div className="weather-temp">{weather ? `${weather.temp}°C` : "--"}</div>
      <div className="weather-location">{weather?.name || "Search for a city"}</div>
      <div className="data-container">
        <div className="element">
          <img src={humidity_icon} alt="" className="icon" />
          <div className="data">
            <div className="humidity-percent">{weather ? `${weather.humidity}%` : "--"}</div>
            <div className="text">Humidity</div>
          </div>
        </div>

        <div className="element">
          <img src={wind_icon} alt="" className="icon" />
          <div className="data">
            <div className="wind-rate">{weather ? `${weather.wind} km/h` : "--"}</div>
            <div className="text">Wind Speed</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WeatherApp;
