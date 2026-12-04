const FEMALE_HINTS = [
  "swara",
  "google हिन्दी",
  "google hindi",
  "kalpana",
  "lekha",
  "aditi",
  "kajal",
  "ananya",
  "neerja",
  "heera",
  "raveena",
  "zira",
  "aria",
  "jenny",
  "samantha",
  "female",
  "woman",
];

const MALE_HINTS = ["hemant", "madhur", "prabhat", "ravi", "david", "mark", "guy", "ryan", "male"];

let activeAudio = null;
let activePlayId = 0;
const clientAudioCache = new Map();

export function buildFarmIntroScript({ user, weather, plots, liveAlerts, lang }) {
  const isHi = lang === "hi";
  const farmerName = user?.name || (isHi ? "किसान मित्र" : "Farmer");
  const location = user?.location || (isHi ? "आपके क्षेत्र" : "your area");
  const totalAcres = plots.reduce((sum, p) => sum + (Number(p.areaAcres) || 0), 0).toFixed(1);
  const avgMoisture = plots.length
    ? Math.round(plots.reduce((sum, p) => sum + (Number(p.moisture) || 0), 0) / plots.length)
    : 0;
  const cropList = Array.from(new Set(plots.map((p) => p.crop).filter(Boolean))).join(", ");

  const temp = weather?.current?.temp;
  const humidity = weather?.current?.humidity;
  const rainProb = weather?.current?.rainProb;

  const topAlert = liveAlerts?.[0];
  const alertLine = topAlert ? (isHi ? topAlert.hi : topAlert.en) : "";

  if (isHi) {
    const weatherPart =
      typeof temp === "number"
        ? `आज का तापमान ${temp} डिग्री सेल्सियस है, आर्द्रता ${humidity} प्रतिशत और बारिश की संभावना ${rainProb} प्रतिशत है।`
        : "लाइव मौसम डेटा लोड हो रहा है।";
    const plotsPart = `आपके पास कुल ${totalAcres} एकड़ में ${plots.length} सक्रिय खेत हैं, जिनमें ${cropList || "फसलें"} लगी हैं, और औसत मिट्टी नमी ${avgMoisture} प्रतिशत है।`;
    const alertPart = alertLine ? ` मुख्य सूचना: ${alertLine}।` : "";
    return `नमस्ते ${farmerName}! ${location} में आपके स्मार्ट कृषि डैशबोर्ड में आपका स्वागत है। ${weatherPart} ${plotsPart}${alertPart}`;
  }

  const weatherPart =
    typeof temp === "number"
      ? `Current weather is ${temp} degrees Celsius with ${humidity} percent humidity and a ${rainProb} percent chance of rain.`
      : "Live weather telemetry is syncing.";
  const plotsPart = `You are managing ${plots.length} active plots covering ${totalAcres} acres, growing ${cropList || "crops"}, with an average soil moisture of ${avgMoisture} percent.`;
  const alertPart = alertLine ? ` Priority update: ${alertLine}.` : "";

  return `Namaste ${farmerName}! Welcome to AgriCopilot for your farm in ${location}. ${weatherPart} ${plotsPart}${alertPart}`;
}

export function isSpeechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function scoreVoice(voice, targetLang) {
  const vLang = voice.lang.toLowerCase();
  const vName = voice.name.toLowerCase();
  const prefix = targetLang === "hi" ? "hi" : "en";
  if (!vLang.startsWith(prefix)) return -1;

  let score = vLang === (targetLang === "hi" ? "hi-in" : "en-in") ? 20 : 10;

  const femaleIdx = FEMALE_HINTS.findIndex((hint) => vName.includes(hint));
  if (femaleIdx >= 0) score += 100 - femaleIdx;
  if (vName.includes("natural") || vName.includes("online") || vName.includes("google")) score += 15;
  if (MALE_HINTS.some((hint) => vName.includes(hint))) score -= 80;
  return score;
}

export function pickFemaleVoice(lang = "hi") {
  if (!isSpeechSupported()) return { voice: null, isFemaleMatch: false };
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return { voice: null, isFemaleMatch: false };

  let best = null;
  let bestScore = -1;
  for (const voice of voices) {
    const sc = scoreVoice(voice, lang);
    if (sc > bestScore) {
      bestScore = sc;
      best = voice;
    }
  }

  if (!best) return { voice: null, isFemaleMatch: false };
  const isFemaleMatch = FEMALE_HINTS.some((hint) => best.name.toLowerCase().includes(hint));
  return { voice: best, isFemaleMatch };
}

export function stopFarmVoice() {
  activePlayId += 1;
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

function playBrowserSpeech({ script, lang, onStart, onEnd, onError }) {
  if (!isSpeechSupported()) {
    onError?.("Voice output is not supported in this browser.");
    onEnd?.();
    return;
  }
  const { voice, isFemaleMatch } = pickFemaleVoice(lang);
  if (lang === "hi" && !voice) {
    onError?.("No Hindi voice in browser and Gemini TTS unavailable.");
    onEnd?.();
    return;
  }
  const utter = new SpeechSynthesisUtterance(script);
  utter.lang = lang === "hi" ? "hi-IN" : "en-IN";
  utter.rate = 0.96;
  if (voice) utter.voice = voice;
  utter.pitch = isFemaleMatch ? 1.0 : 1.12;
  utter.onstart = () => onStart?.();
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  onStart?.();
  window.speechSynthesis.speak(utter);
}

export async function speakFarmIntro({ script, lang = "hi", onLoading, onStart, onEnd, onError }) {
  stopFarmVoice();
  const playId = activePlayId;
  const voiceName = "Aoede";
  const cacheKey = `${voiceName}:${script}`;

  try {
    let audioPayload = clientAudioCache.get(cacheKey);
    if (!audioPayload) {
      onLoading?.(true);
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: script, lang, voiceName }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `TTS HTTP ${res.status}`);
      }
      audioPayload = await res.json();
      clientAudioCache.set(cacheKey, audioPayload);
    }

    if (playId !== activePlayId) return;
    onLoading?.(false);

    const dataUrl = `data:${audioPayload.mimeType || "audio/wav"};base64,${audioPayload.audioBase64}`;
    const audio = new Audio(dataUrl);
    activeAudio = audio;
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      onEnd?.();
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      onError?.("Unable to play synthesized audio.");
      onEnd?.();
    };

    onStart?.(audioPayload.voiceName || "Aoede");
    await audio.play();
  } catch (err) {
    if (playId !== activePlayId) return;
    onLoading?.(false);
    // Fallback to browser SpeechSynthesis if server TTS is unavailable
    if (String(err.message || "").includes("NO_AI_KEY") || isSpeechSupported()) {
      playBrowserSpeech({ script, lang, onStart, onEnd, onError });
      return;
    }
    onError?.(err.message || "Voice playback failed.");
    onEnd?.();
  }
}
