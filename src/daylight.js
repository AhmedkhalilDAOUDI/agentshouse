// Pure lighting model: time and weather in, light settings out. Colours are linear-ish
// [r, g, b] in sRGB display values; minutes count from midnight.
export const WEATHER = {
  clear: { label: 'Clear', cloud: 0 },
  cloudy: { label: 'Cloudy', cloud: 0.75 },
  fog: { label: 'Fog', cloud: 0.92 },
  rain: { label: 'Rain', cloud: 0.88 },
  snow: { label: 'Snow', cloud: 0.8 },
};

const DAY = 1440;
const mod = (n) => ((n % DAY) + DAY) % DAY;
const clamp = (n) => Math.min(1, Math.max(0, n));
const smooth = (a, b, n) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function daylight({ minutes, sunrise = 420, sunset = 1140, weather = 'clear' }) {
  const since = mod(minutes - sunrise), length = mod(sunset - sunrise) || 1;
  const up = since < length;
  const progress = up ? since / length : (since - length) / (DAY - length);
  const altitude = Math.sin(Math.PI * progress) * (up ? 1 : -1);

  const { cloud } = WEATHER[weather];
  const day = smooth(-0.32, 0.16, altitude);
  const golden = Math.exp(-((altitude / 0.24) ** 2)) * (1 - cloud * 0.8);
  // The sun (or moon) always shines over the window wall, sweeping right to left.
  const sweep = (progress - 0.5) * 2;
  const direction = [up ? sweep * 1.15 : 0.3, 0.3 + 0.19 * Math.abs(altitude), -1];

  const overcast = weather === 'snow' ? [0.8, 0.82, 0.845] : [0.885, 0.893, 0.9];   // deeper, so flakes show
  const noon = mix([0.985, 0.973, 0.953], overcast, cloud), dusk = [0.47, 0.475, 0.54], night = [0.075, 0.08, 0.095];
  const sky = day < 0.5 ? mix(night, dusk, day * 2) : mix(dusk, noon, day * 2 - 1);
  const background = mix(sky, [0.97, 0.86, 0.77], golden * 0.5 * smooth(-0.02, 0.2, altitude));
  return {
    altitude, day, direction, background,
    dark: background[0] * 0.3 + background[1] * 0.59 + background[2] * 0.11 < 0.52,
    sun: up ? smooth(0, 0.22, altitude) * (1 - cloud) : 0.2 * smooth(0, 0.3, -altitude) * (1 - cloud * 0.8),
    sunColor: up ? mix([1, 0.965, 0.9], [1, 0.66, 0.4], golden) : [0.6, 0.72, 1],
    sky: 0.13 + 0.87 * day * (1 - cloud * 0.22),
    skyColor: mix([0.62, 0.71, 0.95], [1, 0.985, 0.965], day),
    lamps: clamp(0.1 + 0.9 * (1 - smooth(0.05, 0.6, altitude)) + cloud * 0.25 * day),
  };
}
