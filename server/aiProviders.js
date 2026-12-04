import { getActiveAiProvider, getServerEnv } from "./env.js";

function extractJsonObject(text) {
  const cleaned = text.trim().replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  return JSON.parse(cleaned);
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
];
const GEMINI_TTS_MODELS = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
  "gemini-2.5-flash-preview-tts",
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiOnce({ apiKey, targetModel, systemPrompt, userParts, expectJson }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent`;

  const body = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: "user", parts: userParts }],
  };

  if (expectJson) {
    body.generationConfig = { responseMimeType: "application/json" };
  }

  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(body),
  });
}

async function callGemini({ apiKey, model, systemPrompt, userParts, expectJson }) {
  const preferred = model || DEFAULT_GEMINI_MODEL;
  const candidates = Array.from(new Set([preferred, ...GEMINI_FALLBACK_MODELS]));
  let lastErrorText = "";
  let lastStatus = 500;

  for (const targetModel of candidates) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const res = await callGeminiOnce({
        apiKey,
        targetModel,
        systemPrompt,
        userParts,
        expectJson,
      });

      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
        if (!text) {
          throw new Error("Empty response from Gemini API");
        }
        return expectJson ? extractJsonObject(text) : text;
      }

      lastStatus = res.status;
      lastErrorText = await res.text();

      const retryable = res.status === 503 || res.status === 429 || res.status === 500;
      if (retryable && attempt === 0) {
        await sleep(500);
        continue;
      }
      if (res.status === 404 || retryable) {
        break;
      }

      throw new Error(`Gemini API error (${res.status}): ${lastErrorText}`);
    }
  }

  throw new Error(`Gemini API error (${lastStatus}): ${lastErrorText}`);
}

async function callOpenAI({ apiKey, model, systemPrompt, messages, expectJson }) {
  const targetModel = model || "gpt-4o-mini";
  const body = {
    model: targetModel,
    messages: [{ role: "system", content: systemPrompt }, ...messages],
  };

  if (expectJson) {
    body.response_format = { type: "json_object" };
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const text = data.choices?.[0]?.message?.content || "";
  if (!text) {
    throw new Error("Empty response from OpenAI API");
  }
  return expectJson ? extractJsonObject(text) : text;
}

export async function runAiText({ systemPrompt, userPrompt, history = [], expectJson = false }) {
  const env = getServerEnv();
  const provider = getActiveAiProvider(env);
  if (!provider) {
    const err = new Error("No AI API key configured in .env.local");
    err.code = "NO_AI_KEY";
    throw err;
  }

  if (provider === "gemini") {
    const historyBlock = history
      .slice(-6)
      .map((m) => `${m.sender === "user" ? "Farmer" : "Assistant"}: ${m.text}`)
      .join("\n");
    const fullPrompt = historyBlock ? `${historyBlock}\nFarmer: ${userPrompt}` : userPrompt;
    return {
      provider,
      result: await callGemini({
        apiKey: env.GEMINI_API_KEY.trim(),
        model: env.GEMINI_MODEL?.trim(),
        systemPrompt,
        userParts: [{ text: fullPrompt }],
        expectJson,
      }),
    };
  }

  const openAiMessages = [
    ...history.slice(-6).map((m) => ({
      role: m.sender === "user" ? "user" : "assistant",
      content: m.text,
    })),
    { role: "user", content: userPrompt },
  ];

  return {
    provider,
    result: await callOpenAI({
      apiKey: env.OPENAI_API_KEY.trim(),
      model: env.OPENAI_MODEL?.trim(),
      systemPrompt,
      messages: openAiMessages,
      expectJson,
    }),
  };
}

export async function runAiVision({ systemPrompt, userPrompt, imageBase64, mimeType }) {
  const env = getServerEnv();
  const provider = getActiveAiProvider(env);
  if (!provider) {
    const err = new Error("No AI API key configured in .env.local");
    err.code = "NO_AI_KEY";
    throw err;
  }

  if (provider === "gemini") {
    return {
      provider,
      result: await callGemini({
        apiKey: env.GEMINI_API_KEY.trim(),
        model: env.GEMINI_MODEL?.trim(),
        systemPrompt,
        userParts: [
          { text: userPrompt },
          { inlineData: { mimeType: mimeType || "image/jpeg", data: imageBase64 } },
        ],
        expectJson: true,
      }),
    };
  }

  return {
    provider,
    result: await callOpenAI({
      apiKey: env.OPENAI_API_KEY.trim(),
      model: env.OPENAI_MODEL?.trim(),
      systemPrompt,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: userPrompt },
            {
              type: "image_url",
              image_url: { url: `data:${mimeType || "image/jpeg"};base64,${imageBase64}` },
            },
          ],
        },
      ],
      expectJson: true,
    }),
  };
}

function pcm16ToWavBase64(pcmBase64, sampleRate = 24000, channels = 1) {
  const pcmBuf = Buffer.from(pcmBase64, "base64");
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmBuf.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcmBuf.length, 40);

  return Buffer.concat([header, pcmBuf]).toString("base64");
}

const ttsCache = new Map();

export async function runAiTts({ text, voiceName = "Aoede" }) {
  const env = getServerEnv();
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error("GEMINI_API_KEY is not configured in .env.local");
    err.code = "NO_AI_KEY";
    throw err;
  }

  const cacheKey = `${voiceName}:${text}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) return cached;

  let lastStatus = 500;
  let lastErrorText = "";

  for (const targetModel of GEMINI_TTS_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent`;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const inline = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (!inline?.data) {
          throw new Error("Empty audio payload from Gemini TTS");
        }
        let mimeType = inline.mimeType || "audio/wav";
        let audioBase64 = inline.data;
        if (mimeType.toLowerCase().includes("audio/l16") || mimeType.toLowerCase().includes("pcm")) {
          const rateMatch = /rate=(\d+)/i.exec(mimeType);
          const rate = rateMatch ? Number(rateMatch[1]) : 24000;
          audioBase64 = pcm16ToWavBase64(inline.data, rate, 1);
          mimeType = "audio/wav";
        }
        const output = { model: targetModel, voiceName, mimeType, audioBase64 };
        if (ttsCache.size >= 15) {
          const firstKey = ttsCache.keys().next().value;
          ttsCache.delete(firstKey);
        }
        ttsCache.set(cacheKey, output);
        return output;
      }

      lastStatus = res.status;
      lastErrorText = await res.text();
      const retryable = res.status === 503 || res.status === 429 || res.status === 500;
      if (retryable && attempt === 0) {
        await sleep(500);
        continue;
      }
      if (res.status === 404 || retryable) {
        break;
      }
      throw new Error(`Gemini TTS error (${res.status}): ${lastErrorText}`);
    }
  }

  throw new Error(`Gemini TTS error (${lastStatus}): ${lastErrorText}`);
}
