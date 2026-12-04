import { getServerEnv } from "./env.js";

function mapWmoCode(code) {
  if (code === 0) return { key: "sunny", icon: "☀️" };
  if (code === 1 || code === 2) return { key: "partly", icon: "⛅" };
  if (code === 3 || code === 45 || code === 48) return { key: "cloudy", icon: "☁️" };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return { key: "rainy", icon: "🌧️" };
  }
  return { key: "partly", icon: "🌤️" };
}

function mapOwmCondition(main = "") {
  const m = main.toLowerCase();
  if (m.includes("rain") || m.includes("drizzle") || m.includes("thunder")) {
    return { key: "rainy", icon: "🌧️" };
  }
  if (m.includes("cloud")) return { key: "cloudy", icon: "☁️" };
  if (m.includes("clear")) return { key: "sunny", icon: "☀️" };
  return { key: "partly", icon: "⛅" };
}

function buildDynamicAlerts(current, forecast) {
  const alerts = [];
  const nextRain = forecast[1]?.rainProb ?? current.rainProb ?? 0;
  const maxTemp = Math.max(...forecast.map((d) => d.tempMax), current.temp);

  if (nextRain >= 60) {
    alerts.push({
      id: "weather-rain",
      type: "rain",
      severity: "high",
      icon: "🌧️",
      en: `High rain probability (${nextRain}%) expected tomorrow — delay irrigation & fertilizer spray`,
      hi: `कल भारी बारिश की संभावना (${nextRain}%) — सिंचाई और छिड़काव स्थगित करें`,
    });
  }
  if (maxTemp >= 37) {
    alerts.push({
      id: "weather-heat",
      type: "heat",
      severity: "high",
      icon: "🌡️",
      en: `Heat stress warning (${Math.round(maxTemp)}°C peak) — schedule early-morning irrigation`,
      hi: `उच्च तापमान चेतावनी (${Math.round(maxTemp)}°C) — सुबह जल्दी हल्की सिंचाई करें`,
    });
  }
  if (current.humidity >= 75) {
    alerts.push({
      id: "weather-fungal",
      type: "pest",
      severity: "med",
      icon: "🍄",
      en: `High humidity (${current.humidity}%) increases fungal blight risk — inspect lower leaves`,
      hi: `अधिक आर्द्रता (${current.humidity}%) से फफूंद रोग का जोखिम — निचली पत्तियों की जांच करें`,
    });
  }
  if (current.windSpeed >= 22) {
    alerts.push({
      id: "weather-wind",
      type: "wind",
      severity: "med",
      icon: "💨",
      en: `Strong winds (${Math.round(current.windSpeed)} km/h) — avoid foliar spraying today`,
      hi: `तेज़ हवा (${Math.round(current.windSpeed)} km/h) — आज पत्ती छिड़काव से बचें`,
    });
  }
  if (alerts.length === 0) {
    alerts.push({
      id: "weather-clear",
      type: "ok",
      severity: "low",
      icon: "🌱",
      en: `Favorable field conditions (${Math.round(current.temp)}°C, ${current.humidity}% RH) — ideal window for field operations`,
      hi: `अनुकूल मौसम (${Math.round(current.temp)}°C, ${current.humidity}% आर्द्रता) — खेती कार्यों के लिए उपयुक्त समय`,
    });
  }

  return alerts;
}

async function fetchOpenMeteo(lat, lon) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,et0_fao_evapotranspiration` +
    `&timezone=auto&forecast_days=7`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Open-Meteo error (${res.status})`);
  }
  const data = await res.json();

  const curCond = mapWmoCode(data.current?.weather_code ?? 1);
  const current = {
    temp: Math.round(data.current?.temperature_2m ?? 28),
    humidity: Math.round(data.current?.relative_humidity_2m ?? 60),
    rainProb: Math.round(data.current?.precipitation_probability ?? data.daily?.precipitation_probability_max?.[0] ?? 10),
    windSpeed: Math.round(data.current?.wind_speed_10m ?? 10),
    conditionKey: curCond.key,
    icon: curCond.icon,
    et0: Number((data.daily?.et0_fao_evapotranspiration?.[0] ?? 3.8).toFixed(1)),
  };

  const times = data.daily?.time || [];
  const forecast = times.map((isoDate, i) => {
    const cond = mapWmoCode(data.daily.weather_code?.[i] ?? 1);
    return {
      date: isoDate,
      isToday: i === 0,
      icon: cond.icon,
      conditionKey: cond.key,
      tempMax: Math.round(data.daily.temperature_2m_max?.[i] ?? current.temp),
      tempMin: Math.round(data.daily.temperature_2m_min?.[i] ?? current.temp - 8),
      rainProb: Math.round(data.daily.precipitation_probability_max?.[i] ?? 0),
      rainMm: Number((data.daily.precipitation_sum?.[i] ?? 0).toFixed(1)),
    };
  });

  return {
    provider: "open-meteo",
    lat,
    lon,
    current,
    forecast,
    alerts: buildDynamicAlerts(current, forecast),
  };
}

async function fetchOpenWeatherMap(lat, lon, apiKey) {
  const [curRes, fcRes] = await Promise.all([
    fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${apiKey}`),
    fetch(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${apiKey}`),
  ]);

  if (!curRes.ok || !fcRes.ok) {
    throw new Error(`OpenWeatherMap error (${curRes.status}/${fcRes.status})`);
  }

  const curJson = await curRes.json();
  const fcJson = await fcRes.json();

  const curCond = mapOwmCondition(curJson.weather?.[0]?.main);
  const byDay = new Map();
  for (const entry of fcJson.list || []) {
    const dayKey = entry.dt_txt.slice(0, 10);
    const existing = byDay.get(dayKey) || {
      date: dayKey,
      tempMax: -Infinity,
      tempMin: Infinity,
      rainProb: 0,
      rainMm: 0,
      cond: mapOwmCondition(entry.weather?.[0]?.main),
    };
    existing.tempMax = Math.max(existing.tempMax, entry.main.temp_max);
    existing.tempMin = Math.min(existing.tempMin, entry.main.temp_min);
    existing.rainProb = Math.max(existing.rainProb, Math.round((entry.pop || 0) * 100));
    existing.rainMm += entry.rain?.["3h"] || 0;
    byDay.set(dayKey, existing);
  }

  const forecast = Array.from(byDay.values())
    .slice(0, 7)
    .map((d, i) => ({
      date: d.date,
      isToday: i === 0,
      icon: d.cond.icon,
      conditionKey: d.cond.key,
      tempMax: Math.round(d.tempMax),
      tempMin: Math.round(d.tempMin),
      rainProb: d.rainProb,
      rainMm: Number(d.rainMm.toFixed(1)),
    }));

  const current = {
    temp: Math.round(curJson.main?.temp ?? 28),
    humidity: Math.round(curJson.main?.humidity ?? 60),
    rainProb: forecast[0]?.rainProb ?? 10,
    windSpeed: Math.round((curJson.wind?.speed ?? 3) * 3.6),
    conditionKey: curCond.key,
    icon: curCond.icon,
    et0: 4.0,
  };

  return {
    provider: "openweathermap",
    lat,
    lon,
    current,
    forecast,
    alerts: buildDynamicAlerts(current, forecast),
  };
}

export async function getWeatherReport(lat = 26.8467, lon = 80.9462) {
  const env = getServerEnv();
  const owmKey = env.OPENWEATHER_API_KEY?.trim();

  if (owmKey) {
    try {
      return await fetchOpenWeatherMap(lat, lon, owmKey);
    } catch {
      return await fetchOpenMeteo(lat, lon);
    }
  }

  return await fetchOpenMeteo(lat, lon);
}

export async function geocodeLocation(query) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Geocoding error (${res.status})`);
  }
  const data = await res.json();
  return (data.results || []).map((item) => ({
    name: [item.name, item.admin1, item.country].filter(Boolean).join(", "),
    lat: item.latitude,
    lon: item.longitude,
  }));
}

export async function reverseGeocode(lat, lon) {
  try {
    const bdcRes = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`
    );
    if (bdcRes.ok) {
      const bdc = await bdcRes.json();
      const parts = Array.from(
        new Set([bdc.city || bdc.locality, bdc.principalSubdivision].filter(Boolean))
      );
      if (parts.length > 0) {
        return { name: parts.join(", "), lat, lon };
      }
    }
  } catch {
    // Fall back to Nominatim
  }

  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
      { headers: { "User-Agent": "AgriCopilot-SIH2026/1.0" } }
    );
    if (nomRes.ok) {
      const nom = await nomRes.json();
      const addr = nom.address || {};
      const city = addr.village || addr.town || addr.city || addr.county;
      const parts = Array.from(new Set([city, addr.state].filter(Boolean)));
      if (parts.length > 0) {
        return { name: parts.join(", "), lat, lon };
      }
    }
  } catch {
    // Fall back to coordinates
  }

  return { name: `${lat.toFixed(4)}, ${lon.toFixed(4)}`, lat, lon };
}
