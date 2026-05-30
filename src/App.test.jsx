import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { advice, toSpeed } from "./weather";

const hourly = Array.from({ length: 30 }, (_, i) => i);
const forecast = (temp) => ({
  current: { time: "2024-05-01T00:15", temperature_2m: temp, apparent_temperature: temp, relative_humidity_2m: 40, weather_code: 0, is_day: 1, cloud_cover: 1, pressure_msl: 1000, wind_speed_10m: 36 },
  hourly: {
    time: hourly.map((i) => `2024-05-0${1 + Math.floor(i / 24)}T${String(i % 24).padStart(2, "0")}:00`),
    temperature_2m: hourly, apparent_temperature: hourly.map(() => 20), precipitation_probability: hourly.map(() => 0), weather_code: hourly.map(() => 0), wind_speed_10m: hourly.map(() => 0), is_day: hourly.map(() => 1),
  },
  daily: { time: ["2024-05-01"], weather_code: [0], temperature_2m_max: [31], temperature_2m_min: [19], sunrise: ["2024-05-01T05:30"], sunset: ["2024-05-01T18:30"], uv_index_max: [2], precipitation_probability_max: [0] },
});

const ok = (body) => ({ ok: true, json: async () => body });

beforeEach(() => {
  localStorage.clear();
  global.fetch = vi.fn(async (url) => {
    if (url.includes("geocoding")) {
      return ok(url.includes("Delhi") ? { results: [{ name: "Delhi", country: "India", latitude: 28, longitude: 77 }] } : {});
    }
    if (url.includes("air-quality")) return ok({ current: { us_aqi: 160 } });
    return ok(forecast(url.includes("latitude=28") ? 41 : 11));
  });
});

const search = (city) => {
  fireEvent.change(screen.getByPlaceholderText("Search"), { target: { value: city } });
  fireEvent.click(screen.getByText("Add city"));
};

test("shows the default city with air quality", async () => {
  render(<App />);
  expect(await screen.findByText("160 · Unhealthy")).toBeInTheDocument();
  expect(screen.getByText("36 km/h")).toBeInTheDocument();
});

test("adds a city to compare and removes it", async () => {
  render(<App />);
  search("Delhi");
  expect(await screen.findByText("41°")).toBeInTheDocument();
  expect(screen.getByLabelText("Remove London")).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Remove Delhi"));
  expect(screen.queryByLabelText("Remove Delhi")).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem("weatherCities"))).toHaveLength(1);
});

test("shows an error for an unknown city", async () => {
  render(<App />);
  search("nowhere");
  expect(await screen.findByRole("alert")).toHaveTextContent('No city called "nowhere" was found');
});

test("switches units", async () => {
  render(<App />);
  await screen.findByText("36 km/h");
  fireEvent.click(screen.getByText("Show °F"));
  expect(screen.getByText("22 mph")).toBeInTheDocument();
  expect(toSpeed(36, true)).toBe("36 km/h");
});

test("gives rain advice", () => {
  const hours = [{ time: "2024-05-01T09:00", rain: 70, feels: 20, wind: 1 }];
  expect(advice({ hours, uv: 1, aqi: 1 })).toEqual(["Take an umbrella: rain is likely around 09:00."]);
});
