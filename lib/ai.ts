import OpenAI from "openai";
import { readFileSync } from "fs";
import { join } from "path";

interface AIConfig {
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

function loadConfig(): AIConfig {
  try {
    const configPath = join(process.cwd(), "config", "ai.json");
    const content = readFileSync(configPath, "utf-8");
    return JSON.parse(content);
  } catch {
    return {};
  }
}

export function getAI() {
  const fileConfig = loadConfig();
  const baseURL = fileConfig.baseUrl || process.env.AI_BASE_URL || "http://localhost:8080/v1";
  const apiKey = fileConfig.apiKey || process.env.AI_API_KEY || "sk-placeholder";

  return new OpenAI({ baseURL, apiKey });
}

export function getModel() {
  const fileConfig = loadConfig();
  return fileConfig.model || process.env.AI_MODEL || "grok-3";
}
