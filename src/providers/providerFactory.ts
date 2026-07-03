import { getConfig, type AppConfig } from "../config.js";
import { GeminiVisionProvider } from "./geminiVisionProvider.js";
import { QwenVisionProvider } from "./qwenVisionProvider.js";
import {
  MockVisionProvider,
  parseVisionProviderName,
  VisionProviderError,
  type VisionProvider,
  type VisionProviderName,
  type VisionProviderStatus
} from "./visionProvider.js";

function isQwenBaseUrlConfigured(baseUrl: string): boolean {
  return baseUrl.trim() !== "" && !baseUrl.includes("{WorkspaceId}");
}

export function getVisionProviderStatus(config: AppConfig = getConfig()): VisionProviderStatus {
  const provider = parseVisionProviderName(config.visionProvider);

  if (provider === "qwen") {
    const missingEnv = [
      config.qwenApiKey ? undefined : "QWEN_API_KEY",
      isQwenBaseUrlConfigured(config.qwenBaseUrl) ? undefined : "QWEN_BASE_URL",
      config.qwenModel ? undefined : "QWEN_MODEL"
    ].filter((value): value is string => Boolean(value));

    return {
      provider,
      model: config.qwenModel,
      configured: missingEnv.length === 0,
      missingEnv
    };
  }

  if (provider === "gemini") {
    const missingEnv = [
      config.geminiApiKey ? undefined : "GEMINI_API_KEY",
      config.geminiModel ? undefined : "GEMINI_MODEL"
    ].filter((value): value is string => Boolean(value));

    return {
      provider,
      model: config.geminiModel,
      configured: missingEnv.length === 0,
      missingEnv
    };
  }

  return {
    provider,
    model: "mock",
    configured: true,
    missingEnv: []
  };
}

function assertConfigured(status: VisionProviderStatus): void {
  if (!status.configured) {
    throw new VisionProviderError(
      `Vision provider ${status.provider} is not configured.`,
      "VISION_PROVIDER_NOT_CONFIGURED",
      status.provider,
      { missingEnv: status.missingEnv }
    );
  }
}

export function createVisionProvider(config: AppConfig = getConfig()): VisionProvider {
  const status = getVisionProviderStatus(config);
  assertConfigured(status);

  if (status.provider === "qwen") {
    return new QwenVisionProvider({
      apiKey: config.qwenApiKey ?? "",
      baseUrl: config.qwenBaseUrl,
      model: config.qwenModel
    });
  }

  if (status.provider === "gemini") {
    return new GeminiVisionProvider({
      apiKey: config.geminiApiKey ?? "",
      model: config.geminiModel
    });
  }

  return new MockVisionProvider();
}

export function getActiveVisionProviderName(config: AppConfig = getConfig()): VisionProviderName {
  return getVisionProviderStatus(config).provider;
}
