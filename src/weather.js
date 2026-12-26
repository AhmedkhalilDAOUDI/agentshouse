// Live weather from Open-Meteo (free, no key). Only called after someone picks a city.
export function kindFromCode(code) {
  if (code <= 1) return 'clear';
  if (code <= 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return 'rain';
}

async function ask(url) {
  let response;
  try { response = await fetch(url, { signal: AbortSignal.timeout(10000) }); } catch { throw new Error('Couldn’t reach Open-Meteo. Check the connection and try again.'); }
  if (!response.ok) throw new Error('Open-Meteo didn’t answer. Try again in a few minutes.');
  return response.json();
}

export async function findCity(name) {
  const { results } = await ask(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(name)}`);
  if (!results?.length) throw new Error(`No city found for “${name}”. Check the spelling.`);
  const [{ name: city, country, latitude, longitude }] = results;
  // One decimal is about 10 km: enough for weather, and no more precise than needed.
  return { name: city, country: country ?? '', latitude: +latitude.toFixed(1), longitude: +longitude.toFixed(1) };
}

export async function fetchWeather({ latitude, longitude }) {
  const data = await ask(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&daily=sunrise,sunset&timeformat=unixtime&timezone=auto&forecast_days=1`);
  const minutes = (unix) => { const d = new Date(unix * 1000); return d.getHours() * 60 + d.getMinutes(); };
  const sunrise = minutes(data.daily.sunrise[0]), sunset = minutes(data.daily.sunset[0]);
  const report = { kind: kindFromCode(data.current.weather_code), temperature: Math.round(data.current.temperature_2m) };
  // Polar day and night have no usable sunrise, so the default hours stay in place.
  return Number.isFinite(sunrise) && sunrise !== sunset ? { ...report, sunrise, sunset } : report;
}
