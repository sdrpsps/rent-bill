import "dotenv/config";
import { isAbsolute, resolve } from "node:path";

export type AppConfig = {
  databaseUrl: string;
  visionProvider: string;
  qwenApiKey?: string;
  qwenBaseUrl: string;
  qwenModel: string;
  geminiApiKey?: string;
  geminiModel: string;
  nodeEnv: string;
};

export function normalizeDatabaseUrl(databaseUrl: string): string {
  if (!databaseUrl.startsWith("file:")) {
    return databaseUrl;
  }

  const path = databaseUrl.slice("file:".length);
  if (isAbsolute(path)) {
    return databaseUrl;
  }

  return `file:${resolve(process.cwd(), path)}`;
}

export function getConfig(): AppConfig {
  const databaseUrl = normalizeDatabaseUrl(process.env.DATABASE_URL ?? "file:./data/rent-bill.db");
  return {
    databaseUrl,
    visionProvider: process.env.VISION_PROVIDER ?? "qwen",
    qwenApiKey: process.env.QWEN_API_KEY ?? process.env.DASHSCOPE_API_KEY,
    qwenBaseUrl: process.env.QWEN_BASE_URL ?? "https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
    qwenModel: process.env.QWEN_MODEL ?? "qwen3.6-plus",
    geminiApiKey: process.env.GEMINI_API_KEY,
    geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
    nodeEnv: process.env.NODE_ENV ?? "development"
  };
}
