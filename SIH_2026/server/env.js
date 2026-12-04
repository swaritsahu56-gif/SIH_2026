import fs from "node:fs";
import path from "node:path";

const ROOT_DIR = path.resolve(import.meta.dirname, "..");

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

/**
 * Loads configuration from .env, .env.local, and process.env (in priority order).
 * Reading on demand allows edits to .env.local to take effect without restarting.
 */
export function getServerEnv() {
  const baseEnv = parseEnvFile(path.join(ROOT_DIR, ".env"));
  const localEnv = parseEnvFile(path.join(ROOT_DIR, ".env.local"));
  const merged = { ...baseEnv, ...localEnv };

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
