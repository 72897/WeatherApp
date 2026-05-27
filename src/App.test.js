import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";

const search = (city) => {
  const input = screen.getByPlaceholderText("Search");
  fireEvent.change(input, { target: { value: city } });
  fireEvent.keyDown(input, { key: "Enter" });
};

afterEach(() => {
  delete global.fetch;
});

test("renders the search box", () => {
  render(<App />);
  expect(screen.getByPlaceholderText("Search")).toBeInTheDocument();
});

test("shows an error for an unknown city", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    json: async () => ({ message: "city not found" }),
  });
  render(<App />);
  search("nowhere");
  expect(await screen.findByRole("alert")).toHaveTextContent("city not found");
});

test("converts wind speed from m/s to km/h", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      name: "Delhi",
      main: { humidity: 40, temp: 30.6 },
      wind: { speed: 10 },
      weather: [{ icon: "01d" }],
    }),
  });
  render(<App />);
  search("Delhi");
  expect(await screen.findByText("36 km/h")).toBeInTheDocument();
  expect(screen.getByText("Delhi")).toBeInTheDocument();
});
