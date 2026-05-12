import { NextRequest, NextResponse } from "next/server";
import { readFile, writeFile, mkdir } from "fs/promises";
import { join } from "path";

const CONFIG_PATH = join(process.cwd(), "config", "ai.json");

async function readConfig() {
  try {
    const content = await readFile(CONFIG_PATH, "utf-8");
    return JSON.parse(content);
  } catch {
    return {
      baseUrl: process.env.AI_BASE_URL || "",
      apiKey: process.env.AI_API_KEY || "",
      model: process.env.AI_MODEL || "grok-3",
    };
  }
}

async function writeConfig(config: Record<string, string>) {
  await mkdir(join(process.cwd(), "config"), { recursive: true });
  await writeFile(CONFIG_PATH, JSON.stringify(config, null, 2));
}

// GET /api/config/ai
export async function GET() {
  const config = await readConfig();
  // 脱敏：不返回完整 API key
  return NextResponse.json({
    baseUrl: config.baseUrl || "",
    apiKey: config.apiKey ? "****" + config.apiKey.slice(-4) : "",
    apiKeySet: !!config.apiKey,
    model: config.model || "grok-3",
  });
}

// PUT /api/config/ai
export async function PUT(request: NextRequest) {
  const body = await request.json();
  const existing = await readConfig();

  const config = {
    baseUrl: body.baseUrl !== undefined ? body.baseUrl : existing.baseUrl,
    apiKey: body.apiKey !== undefined && body.apiKey !== "" ? body.apiKey : existing.apiKey,
    model: body.model !== undefined ? body.model : existing.model,
  };

  await writeConfig(config);

  return NextResponse.json({
    success: true,
    baseUrl: config.baseUrl,
    apiKey: "****" + (config.apiKey || "").slice(-4),
    apiKeySet: !!config.apiKey,
    model: config.model,
  });
}
