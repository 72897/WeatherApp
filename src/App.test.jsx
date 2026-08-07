import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import * as rules from "./weather";

const { advice, toSpeed } = rules;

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

test("names the UV index", () => {
  expect([0, 2.6, 7, 10, 12, null].map(rules.uvLevel)).toEqual(["0 · Low", "3 · Moderate", "7 · High", "10 · Very high", "12 · Extreme", "-"]);
});

test("turns degrees into a wind direction", () => {
  expect([0, 50, 180, 337, 350].map(rules.windFrom)).toEqual([" from N", " from NE", " from S", " from NW", " from N"]);
  expect(rules.windFrom(undefined)).toBe("");
});

test("compares tomorrow with today", () => {
  expect(rules.tomorrowText([{ max: 30 }, { max: 25 }])).toBe("Tomorrow will be 5° colder than today.");
  expect(rules.tomorrowText([{ max: 20 }, { max: 25 }], false)).toBe("Tomorrow will be 9° warmer than today.");
  expect(rules.tomorrowText([{ max: 20 }, { max: 21 }])).toContain("about as warm");
  expect(rules.tomorrowText([{ max: 20 }])).toBe("");
});

test("works out the length of the day", () => {
  expect(rules.dayLength("2024-05-01T05:30", "2024-05-01T18:45")).toBe("13 h 15 min");
});

test("finds the longest nice stretch of the day", () => {
  const hour = (h, change) => ({ time: `2024-05-01T${String(h).padStart(2, "0")}:00`, isDay: true, rain: 0, wind: 5, feels: 22, ...change });
  const hours = [hour(8), hour(9), hour(10, { rain: 80 }), hour(11), hour(12), hour(13), hour(14, { feels: 40 }), hour(20, { isDay: false })];
  expect(rules.bestTime(hours)).toBe("Best time to be outside: 11:00 to 14:00.");
  expect(rules.bestTime([hour(8)])).toBe("");
  expect(rules.bestTime([])).toBe("");
});

test("shows the last known weather when the service cannot be reached", async () => {
  const first = render(<App />);
  await screen.findByText("36 km/h");
  first.unmount();
  global.fetch = vi.fn(async () => {
    throw new Error("offline");
  });
  render(<App />);
  expect(await screen.findByRole("status")).toHaveTextContent("Could not load new data");
  expect(screen.getByText("36 km/h")).toBeInTheDocument();
});

test("loads new weather after 15 minutes", () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  try {
    render(<App />);
    const calls = global.fetch.mock.calls.length;
    vi.advanceTimersByTime(15 * 60 * 1000);
    expect(global.fetch.mock.calls.length).toBe(calls * 2);
  } finally {
    vi.useRealTimers();
  }
});

test("tells how humid the air feels", () => {
  expect([rules.comfort(20, 30), rules.comfort(22, 60), rules.comfort(25, 70), rules.comfort(30, 80)]).toEqual(["dry", "pleasant", "humid", "sticky"]);
  expect(rules.comfort(10, 80)).toBe("dry");
});

test("tells when rain starts or stops", () => {
  const hours = (...chances) => chances.map((rain, i) => ({ time: `2024-05-01T1${i}:00`, rain }));
  expect(rules.rainText(hours(0, 10, 60))).toBe("Dry until about 12:00.");
  expect(rules.rainText(hours(70, 60, 20))).toBe("The rain should stop around 12:00.");
  expect(rules.rainText(hours(70, 60))).toBe("Rain is likely all day.");
  expect(rules.rainText(hours(0, 49))).toContain("No rain");
});

test("sums up the week", () => {
  const days = [
    { date: "2024-05-01", max: 30, rain: 10 },
    { date: "2024-05-02", max: 33, rain: 0 },
    { date: "2024-05-03", max: 28, rain: 80 },
  ];
  expect(rules.weekSummary(days)).toBe("Warmest: Thu (33°). Rain is most likely: Fri (80%).");
  expect(rules.weekSummary(days.map((day) => ({ ...day, rain: 0 })), false)).toBe("Warmest: Thu (91°). No rain in sight.");
  expect(rules.weekSummary(days.slice(0, 1))).toBe("");
});

test("a city can be moved to the front", () => {
  const cities = [{ id: "a" }, { id: "b" }, { id: "c" }];
  expect(rules.moveFirst(cities, "c").map((city) => city.id)).toEqual(["c", "a", "b"]);
  expect(rules.moveFirst(cities, "x")).toEqual(cities);
});
