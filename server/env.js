import fs from "node:fs";
import path from "node:path";

const SERVER_DIR = import.meta.dirname;
const ROOT_DIR = path.resolve(SERVER_DIR, "..");

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const result = {};
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

export function getServerEnv() {
  const merged = {
    ...parseEnvFile(path.join(ROOT_DIR, ".env")),
    ...parseEnvFile(path.join(ROOT_DIR, ".env.local")),
    ...parseEnvFile(path.join(SERVER_DIR, ".env")),
    ...parseEnvFile(path.join(SERVER_DIR, ".env.local")),
  };

  for (const key of [
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "OPENAI_API_KEY",
    "OPENAI_MODEL",
    "OPENWEATHER_API_KEY",
    "DATA_GOV_IN_API_KEY",
  ]) {
    if (process.env[key]) {
      merged[key] = process.env[key];
    }
  }

  return merged;
}

export function getActiveAiProvider(env = getServerEnv()) {
  if (env.GEMINI_API_KEY?.trim()) return "gemini";
  if (env.OPENAI_API_KEY?.trim()) return "openai";
  return null;
}
