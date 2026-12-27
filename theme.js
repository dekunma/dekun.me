// Day or night. Starts out as the visitor's system is set, and follows it if
// that changes. The class is first set in index.html, before anything shows.

const FADE = 0.6; // seconds, the same as in style.css
const BARS = { day: "#93cdf6", night: "#000000" }; // the browser's own bars

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

export function mix(from, to, part) {
  const end = channels(to);
  return `rgb(${channels(from).map((value, i) => Math.round(value + (end[i] - value) * part))})`;
}

export class Theme {
  day = false;
  light = 0; // 0 at night, 1 by day, in between while it fades

  constructor() {
    const system = matchMedia("(prefers-color-scheme: light)");
    this.#set(system.matches);
    this.light = this.day ? 1 : 0;
    system.addEventListener("change", () => this.#set(system.matches));
  }

  toggle() {
    this.#set(!this.day);
  }

  update(dt) {
    const step = dt / FADE;
    this.light = Math.max(0, Math.min(1, this.light + (this.day ? step : -step)));
  }

  #set(day) {
    this.day = day;
    document.documentElement.classList.toggle("day", day);
    document.querySelector('meta[name="theme-color"]').content = day ? BARS.day : BARS.night;
  }
}
