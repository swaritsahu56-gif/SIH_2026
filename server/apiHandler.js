import { runAiText, runAiTts, runAiVision } from "./aiProviders.js";
import { getActiveAiProvider, getServerEnv } from "./env.js";
import { getMarketRates } from "./marketService.js";
import { geocodeLocation, getWeatherReport, reverseGeocode } from "./weatherService.js";

const MAX_BODY_BYTES = 10 * 1024 * 1024;

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function buildDeterministicPrecision(weather, plots = [], lang = "en") {
  const isHi = lang === "hi";
  const avgMoisture =
    plots.length > 0
      ? Math.round(plots.reduce((acc, p) => acc + (Number(p.moisture) || 50), 0) / plots.length)
      : 50;
  const rainSoon = (weather?.forecast?.[1]?.rainProb ?? 0) >= 60;
  const temp = weather?.current?.temp ?? 28;
  const humidity = weather?.current?.humidity ?? 60;
  const et0 = weather?.current?.et0 ?? 3.8;

  const waterLiters = rainSoon ? 0 : Math.max(250, Math.round((65 - avgMoisture) * 18 + et0 * 40));
  const pestRisk = humidity >= 75 ? (isHi ? "उच्च" : "High") : humidity >= 60 ? (isHi ? "मध्यम" : "Medium") : isHi ? "कम" : "Low";

  return {
    source: "weather-model",
    irrigation: {
      nextTime: rainSoon ? (isHi ? "बारिश के कारण स्थगित" : "Delayed (rain expected)") : isHi ? "कल सुबह 6:00 बजे" : "Tomorrow 6:00 AM",
      amount: `${waterLiters} L/acre`,
      action: rainSoon
        ? isHi
          ? `कल ${weather.forecast[1].rainProb}% बारिश संभावना — पानी बचाएं`
          : `Rain probability ${weather.forecast[1].rainProb}% tomorrow — skip irrigation`
        : isHi
          ? `मिट्टी नमी ${avgMoisture}% और ET0 ${et0}mm — ${waterLiters}L/एकड़ सिंचाई करें`
          : `Soil moisture ${avgMoisture}% & ET0 ${et0}mm — irrigate ${waterLiters} L/acre`,
    },
    fertilizer: {
      npk: "19:19:19",
      dosage: "25 kg/acre",
      action:
        rainSoon
          ? isHi
            ? "तेज़ बारिश से बहाव से बचने के लिए बारिश के बाद उर्वरक डालें"
            : "Apply fertilizer after rain passes to prevent nutrient runoff"
          : isHi
            ? "सुबह नम मिट्टी में NPK 19:19:19 (25 kg/acre) का उपयोग करें"
            : "Apply balanced NPK 19:19:19 (25 kg/acre) into moist soil",
    },
    pest: {
      risk: pestRisk,
      action:
        humidity >= 75
          ? isHi
            ? `नमी ${humidity}% और तापमान ${temp}°C — फफूंद और माहू की निगरानी, नीम तेल 5ml/L`
            : `Humidity ${humidity}% at ${temp}°C — monitor fungal spots & aphids; neem oil 5ml/L`
          : isHi
            ? "साप्ताहिक फेरोमोन/चिपचिपा ट्रैप जांच जारी रखें"
            : "Continue weekly sticky-trap scouting; risk currently controlled",
    },
    harvest: {
      window: isHi ? "फसल नमी < 14% होने पर कटाई" : "Harvest at grain moisture < 14%",
      yieldEst: `${(18.5 + (100 - Math.abs(60 - avgMoisture)) * 0.04).toFixed(1)} qtl/acre`,
      action: isHi
        ? "सुबह 10 बजे से शाम 4 बजे के बीच कटाई करें ताकि नमी कम रहे"
        : "Harvest during dry midday hours to reduce post-harvest grain drying loss",
    },
  };
}

export async function handleApiRequest(req, res) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.end();
    return;
  }

  const url = new URL(req.url, "http://localhost");
  const pathname = url.pathname;

  try {
    if (req.method === "GET" && pathname === "/api/health") {
      const env = getServerEnv();
      const aiProvider = getActiveAiProvider(env);
      return sendJson(res, 200, {
        aiConfigured: Boolean(aiProvider),
        aiProvider,
        weatherProvider: env.OPENWEATHER_API_KEY?.trim() ? "openweathermap" : "open-meteo",
        mandiConfigured: Boolean(env.DATA_GOV_IN_API_KEY?.trim()),
      });
    }

    if (req.method === "GET" && pathname === "/api/weather") {
      const lat = Number(url.searchParams.get("lat")) || 26.8467;
      const lon = Number(url.searchParams.get("lon")) || 80.9462;
      const report = await getWeatherReport(lat, lon);
      return sendJson(res, 200, report);
    }

    if (req.method === "GET" && pathname === "/api/geocode") {
      const q = url.searchParams.get("q") || "";
      if (!q.trim()) return sendJson(res, 200, { results: [] });
      const results = await geocodeLocation(q.trim());
      return sendJson(res, 200, { results });
    }

    if (req.method === "GET" && pathname === "/api/reverse-geocode") {
      const lat = Number(url.searchParams.get("lat"));
      const lon = Number(url.searchParams.get("lon"));
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        return sendJson(res, 400, { error: "INVALID_COORDS", message: "Valid lat and lon are required." });
      }
      const location = await reverseGeocode(lat, lon);
      return sendJson(res, 200, location);
    }

    if (req.method === "GET" && pathname === "/api/market") {
      const q = url.searchParams.get("q") || "";
      const forceRefresh = url.searchParams.get("refresh") === "1";
      const data = await getMarketRates(q, { forceRefresh });
      return sendJson(res, 200, data);
    }

    if (req.method === "POST" && pathname === "/api/crop-analyze") {
      const body = await readJsonBody(req);
      if (!body.imageBase64) {
        return sendJson(res, 400, { error: "MISSING_IMAGE", message: "Image payload is required." });
      }
      const langLabel = body.lang === "hi" ? "Hindi (हिंदी)" : "English";
      const systemPrompt =
        `You are an expert Indian plant pathologist and agronomist. Analyze the uploaded crop/leaf photo and respond ONLY in valid JSON with keys: ` +
        `healthy (boolean), cropDetected (string), diseaseName (string), severity ("Low"|"Medium"|"High"|"None"), healthScore (integer 0-100), confidence (integer 0-100), diagnosis (string in ${langLabel}), treatmentSteps (array of 3 concise actionable strings in ${langLabel}).`;
      const userPrompt = `Analyze this crop image${body.cropName ? ` (farmer reports crop: ${body.cropName})` : ""}. Be honest if image quality is unclear or not a plant.`;

      const { provider, result } = await runAiVision({
        systemPrompt,
        userPrompt,
        imageBase64: body.imageBase64,
        mimeType: body.mimeType,
      });

      return sendJson(res, 200, { provider, ...result });
    }

    if (req.method === "POST" && pathname === "/api/chat") {
      const body = await readJsonBody(req);
      const message = (body.message || "").trim();
      if (!message) {
        return sendJson(res, 400, { error: "MISSING_MESSAGE", message: "Message is required." });
      }
      const langLabel = body.lang === "hi" ? "Hindi (Devanagari script)" : "English";
      const ctx = body.farmContext || {};
      const systemPrompt =
        `You are AgriCopilot, an expert Indian Smart Agriculture advisor for farmers. Reply clearly, practically, and concisely in ${langLabel}. ` +
        `Current farm context: Location=${ctx.location || "Lucknow, UP"}, Weather=${ctx.temp ?? 28}°C, Humidity=${ctx.humidity ?? 60}%, RainProb=${ctx.rainProb ?? 20}%, Crops=${ctx.cropsSummary || "Wheat, Rice, Cotton"}. ` +
        `Provide specific dosages, timing, organic + chemical options, and relevant Indian government schemes (PM-KISAN, PMFBY, Soil Health Card, KCC) when appropriate.`;

      const { provider, result } = await runAiText({
        systemPrompt,
        userPrompt: message,
        history: body.history || [],
        expectJson: false,
      });

      return sendJson(res, 200, { provider, reply: result });
    }

    if (req.method === "POST" && pathname === "/api/tts") {
      const body = await readJsonBody(req);
      const text = (body.text || "").trim();
      if (!text) {
        return sendJson(res, 400, { error: "MISSING_TEXT", message: "Text is required." });
      }
      const audio = await runAiTts({
        text,
        voiceName: body.voiceName || "Aoede",
      });
      return sendJson(res, 200, audio);
    }

    if (req.method === "POST" && pathname === "/api/precision-advice") {
      const body = await readJsonBody(req);
      const lang = body.lang === "hi" ? "hi" : "en";
      const fallback = buildDeterministicPrecision(body.weather, body.plots, lang);

      if (!getActiveAiProvider()) {
        return sendJson(res, 200, fallback);
      }

      const langLabel = lang === "hi" ? "Hindi (हिंदी)" : "English";
      const systemPrompt =
        `You are a precision agriculture engine. Based on live weather and field telemetry, return ONLY valid JSON in ${langLabel} with exact structure: ` +
        `{"irrigation":{"nextTime":"","amount":"","action":""},"fertilizer":{"npk":"","dosage":"","action":""},"pest":{"risk":"","action":""},"harvest":{"window":"","yieldEst":"","action":""}}`;
      const userPrompt = `Location: ${body.location || "India"}. Current weather: ${JSON.stringify(body.weather?.current || {})}. Forecast: ${JSON.stringify((body.weather?.forecast || []).slice(0, 3))}. Plots: ${JSON.stringify(body.plots || [])}.`;

      try {
        const { provider, result } = await runAiText({
          systemPrompt,
          userPrompt,
          expectJson: true,
        });
        return sendJson(res, 200, { source: provider, ...result });
      } catch {
        return sendJson(res, 200, fallback);
      }
    }

    return sendJson(res, 404, { error: "NOT_FOUND", message: `Unknown API route: ${pathname}` });
  } catch (err) {
    const status = err.code === "NO_AI_KEY" ? 503 : 500;
    return sendJson(res, status, {
      error: err.code || "SERVER_ERROR",
      message: err.message || "Unexpected server error",
    });
  }
}
