// Day or night. Every visit starts at night, until the mountain is clicked.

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

  toggle() {
    this.day = !this.day;
    document.documentElement.classList.toggle("day", this.day);
    document.querySelector('meta[name="theme-color"]').content = this.day ? BARS.day : BARS.night;
  }

  update(dt) {
    const step = dt / FADE;
    this.light = Math.max(0, Math.min(1, this.light + (this.day ? step : -step)));
  }
}
