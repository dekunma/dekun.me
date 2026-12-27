// Leaning a phone left or right moves the camera, like the mouse does.

const FULL = 0.3; // sideways lean that moves the camera all the way (about 17°)
const SETTLE = 6; // seconds in which a new way of holding the phone feels level

const radians = (degrees) => (degrees * Math.PI) / 180;

export class Tilt {
  x = 0; // -1 to 1, how far the phone leans from how it is usually held
  active = false;

  #level = null;
  #last = 0;
  #asked = false;

  constructor() {
    addEventListener("deviceorientation", (event) => this.#read(event));
    // The sideways direction changes when the screen turns, so start afresh.
    screen.orientation?.addEventListener?.("change", () => {
      this.#level = null;
    });
  }

  // iPhones only share this after a tap, through a system dialog. Everywhere
  // else it simply works. Asks at most once per visit.
  ask() {
    if (this.#asked || this.active) return;
    this.#asked = true;
    globalThis.DeviceOrientationEvent?.requestPermission?.().catch(() => {});
  }

  #read({ beta, gamma }) {
    // Computers send empty readings.
    if (beta === null || gamma === null) return;

    // How much gravity pulls towards the right side of the screen. Unlike the
    // raw angles, this does not jump when the phone is held upright.
    const across = Math.cos(radians(beta)) * Math.sin(radians(gamma));
    const along = Math.sin(radians(beta));
    const turned = screen.orientation?.angle ?? globalThis.orientation ?? 0;
    const lean = { 0: across, 90: along, 180: -across, 270: -along, [-90]: -along }[turned] ?? across;

    const now = performance.now();
    const passed = Math.min(0.2, (now - this.#last) / 1000);
    this.#last = now;
    this.#level ??= lean;
    this.#level += (lean - this.#level) * (1 - Math.exp(-passed / SETTLE));

    this.active = true;
    this.x = Math.max(-1, Math.min(1, (lean - this.#level) / FULL));
  }
}
