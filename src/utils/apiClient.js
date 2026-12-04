const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

const CURATED_MANDI_FALLBACK = [
  { crop: "Wheat (गेहूं)", mandi: "Lucknow", state: "Uttar Pradesh", minPrice: 2340, maxPrice: 2490, modalPrice: 2425, arrivalDate: "Baseline" },
  { crop: "Paddy / Rice (धान)", mandi: "Barabanki", state: "Uttar Pradesh", minPrice: 2210, maxPrice: 2380, modalPrice: 2310, arrivalDate: "Baseline" },
  { crop: "Cotton (कपास)", mandi: "Kanpur", state: "Uttar Pradesh", minPrice: 6950, maxPrice: 7300, modalPrice: 7150, arrivalDate: "Baseline" },
  { crop: "Mustard (सरसों)", mandi: "Agra", state: "Uttar Pradesh", minPrice: 5600, maxPrice: 5980, modalPrice: 5820, arrivalDate: "Baseline" },
  { crop: "Potato (आलू)", mandi: "Farrukhabad", state: "Uttar Pradesh", minPrice: 1120, maxPrice: 1380, modalPrice: 1250, arrivalDate: "Baseline" },
  { crop: "Maize (मक्का)", mandi: "Bahraich", state: "Uttar Pradesh", minPrice: 2050, maxPrice: 2240, modalPrice: 2150, arrivalDate: "Baseline" },
];

export function buildApiUrl(path) {
  return `${API_BASE}${path}`;
}

async function fetchBackendJson(path, options) {
  const res = await fetch(buildApiUrl(path), options);
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error("NO_BACKEND");
  }
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.message || `HTTP ${res.status}`);
    err.code = data.error;
    throw err;
  }
  return data;
}

function mapWmoCodeClient(code) {
  if (code === 0) return { key: "sunny", icon: "☀️" };
  if (code === 1 || code === 2) return { key: "partly", icon: "⛅" };
  if (code === 3 || code === 45 || code === 48) return { key: "cloudy", icon: "☁️" };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return { key: "rainy", icon: "🌧️" };
  }
  return { key: "partly", icon: "🌤️" };
}

function buildDynamicAlertsClient(current, forecast) {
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

export async function apiGetHealth() {
  try {
    return await fetchBackendJson("/api/health");
  } catch {
    return {
      aiConfigured: false,
      aiProvider: null,
      weatherProvider: "open-meteo",
      mandiConfigured: false,
    };
  }
}

export async function apiGetWeather(lat, lon) {
  try {
    return await fetchBackendJson(`/api/weather?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
  } catch {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,et0_fao_evapotranspiration` +
      `&timezone=auto&forecast_days=7`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Weather HTTP ${res.status}`);
    const data = await res.json();
    const curCond = mapWmoCodeClient(data.current?.weather_code ?? 1);
    const current = {
      temp: Math.round(data.current?.temperature_2m ?? 28),
      humidity: Math.round(data.current?.relative_humidity_2m ?? 60),
      rainProb: Math.round(data.current?.precipitation_probability ?? data.daily?.precipitation_probability_max?.[0] ?? 10),
      windSpeed: Math.round(data.current?.wind_speed_10m ?? 10),
      conditionKey: curCond.key,
      icon: curCond.icon,
      et0: Number((data.daily?.et0_fao_evapotranspiration?.[0] ?? 3.8).toFixed(1)),
    };
    const forecast = (data.daily?.time || []).map((isoDate, i) => {
      const cond = mapWmoCodeClient(data.daily.weather_code?.[i] ?? 1);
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
      alerts: buildDynamicAlertsClient(current, forecast),
    };
  }
}

export async function apiGeocode(query) {
  try {
    return await fetchBackendJson(`/api/geocode?q=${encodeURIComponent(query)}`);
  } catch {
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`
    );
    if (!res.ok) return { results: [] };
    const data = await res.json();
    return {
      results: (data.results || []).map((item) => ({
        name: [item.name, item.admin1, item.country].filter(Boolean).join(", "),
        lat: item.latitude,
        lon: item.longitude,
      })),
    };
  }
}

export async function apiReverseGeocode(lat, lon) {
  try {
    return await fetchBackendJson(`/api/reverse-geocode?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
  } catch {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`
    );
    if (!res.ok) return { name: `${lat.toFixed(4)}, ${lon.toFixed(4)}`, lat, lon };
    const bdc = await res.json();
    const parts = Array.from(new Set([bdc.city || bdc.locality, bdc.principalSubdivision].filter(Boolean)));
    return { name: parts.length ? parts.join(", ") : `${lat.toFixed(4)}, ${lon.toFixed(4)}`, lat, lon };
  }
}

export async function apiGetMarket(forceRefresh = false) {
  try {
    return await fetchBackendJson(`/api/market${forceRefresh ? "?refresh=1" : ""}`);
  } catch {
    return { source: "curated", apiError: null, records: CURATED_MANDI_FALLBACK };
  }
}

export async function apiPrecisionAdvice(payload) {
  try {
    return await fetchBackendJson("/api/precision-advice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    const { weather, plots = [], lang = "en" } = payload;
    const isHi = lang === "hi";
    const avgMoisture = plots.length
      ? Math.round(plots.reduce((acc, p) => acc + (Number(p.moisture) || 50), 0) / plots.length)
      : 50;
    const rainSoon = (weather?.forecast?.[1]?.rainProb ?? 0) >= 60;
    const temp = weather?.current?.temp ?? 28;
    const humidity = weather?.current?.humidity ?? 60;
    const et0 = weather?.current?.et0 ?? 3.8;
    const waterLiters = rainSoon ? 0 : Math.max(250, Math.round((65 - avgMoisture) * 18 + et0 * 40));

    return {
      source: "weather-model",
      irrigation: {
        nextTime: rainSoon ? (isHi ? "बारिश के कारण स्थगित" : "Delayed (rain expected)") : isHi ? "कल सुबह 6:00 बजे" : "Tomorrow 6:00 AM",
        amount: `${waterLiters} L/acre`,
        action: rainSoon
          ? isHi ? "बारिश की संभावना — सिंचाई स्थगित करें" : "Rain expected tomorrow — skip irrigation"
          : isHi ? `मिट्टी नमी ${avgMoisture}% — ${waterLiters}L/एकड़ सिंचाई करें` : `Soil moisture ${avgMoisture}% — irrigate ${waterLiters} L/acre`,
      },
      fertilizer: {
        npk: "19:19:19",
        dosage: "25 kg/acre",
        action: isHi ? "सुबह नम मिट्टी में NPK 19:19:19 (25 kg/acre) डालें" : "Apply balanced NPK 19:19:19 (25 kg/acre) into moist soil",
      },
      pest: {
        risk: humidity >= 75 ? (isHi ? "उच्च" : "High") : isHi ? "मध्यम" : "Medium",
        action: isHi ? `नमी ${humidity}%, तापमान ${temp}°C — नीम तेल 5ml/L निगरानी` : `Humidity ${humidity}% at ${temp}°C — scout pests; neem oil 5ml/L`,
      },
      harvest: {
        window: isHi ? "दाना नमी < 14% होने पर कटाई" : "Harvest at grain moisture < 14%",
        yieldEst: `${(18.5 + (100 - Math.abs(60 - avgMoisture)) * 0.04).toFixed(1)} qtl/acre`,
        action: isHi ? "सुबह 10 से शाम 4 बजे के बीच कटाई करें" : "Harvest during dry midday hours",
      },
    };
  }
}

export function apiPostChat(payload) {
  return fetchBackendJson("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function apiPostCropAnalyze(payload) {
  return fetchBackendJson("/api/crop-analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function apiPostTts(payload) {
  return fetchBackendJson("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
