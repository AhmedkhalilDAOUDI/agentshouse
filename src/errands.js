import { route } from './routine.js';

// Short visits the resident makes when asked, before going back to its usual status.
// `at`: spots it can be done from. `lasts`: seconds once in position. `acts`: the point
// in that time when the thing itself responds. No rendering here, so it can be tested.
export const ERRANDS = {
  computer: { at: ['desk'], lasts: 8, acts: 0 },
  deskLamp: { at: ['desk'], lasts: 1.5, acts: 0.5 },
  book: { at: ['sofa'], lasts: 9, acts: 0 },
  bed: { at: ['bed'], lasts: 10, acts: 0 },
  floorLamp: { at: ['lamp'], lasts: 1.5, acts: 0.5 },
  wallLamp: { at: ['switch'], lasts: 1.5, acts: 0.5 },
  record: { at: ['record'], lasts: 4.6, acts: 0.84 },
};

export class Errand {
  constructor(name, routine) {
    Object.assign(this, { name, t: 0, acted: false }, ERRANDS[name]);
    const here = routine.walking ? routine.path[0] : routine.place;
    this.spot = this.at.map((spot) => [route(here, spot).length, spot]).sort((a, b) => a[0] - b[0])[0][1];
  }

  get done() { return this.t >= 1; }
  inPosition(routine) { return !routine.walking && routine.place === this.spot && routine.settled === 1; }

  // True once, at the moment the thing should respond.
  update(dt, routine) {
    if (!this.inPosition(routine)) return false;
    this.t = Math.min(1, this.t + dt / this.lasts);
    if (this.acted || this.t < this.acts) return false;
    return this.acted = true;
  }
}
