import { describe, expect, it } from "vitest";
import type { AppConfig } from "../src/config.js";
import { createVisionProvider, getVisionProviderStatus } from "../src/providers/providerFactory.js";
import { VisionProviderError } from "../src/providers/visionProvider.js";

function config(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    databaseUrl: "file:/tmp/rent-bill-test.db",
    visionProvider: "qwen",
    qwenApiKey: "qwen-key",
    qwenBaseUrl: "https://workspace.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
    qwenModel: "qwen3.6-plus",
    geminiApiKey: "gemini-key",
    geminiModel: "gemini-2.5-flash",
    nodeEnv: "test",
    ...overrides
  };
}

describe("provider factory", () => {
  it("selects Qwen by provider name", () => {
    const provider = createVisionProvider(config({ visionProvider: "qwen" }));

    expect(provider.provider).toBe("qwen");
    expect(provider.model).toBe("qwen3.6-plus");
  });

  it("keeps Gemini selectable as fallback provider", () => {
    const provider = createVisionProvider(config({ visionProvider: "gemini" }));

    expect(provider.provider).toBe("gemini");
    expect(provider.model).toBe("gemini-2.5-flash");
  });

  it("reports missing Qwen environment variables", () => {
    const status = getVisionProviderStatus(
      config({
        qwenApiKey: "",
        qwenBaseUrl: "https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com/compatible-mode/v1"
      })
    );

    expect(status.configured).toBe(false);
    expect(status.missingEnv).toEqual(["QWEN_API_KEY", "QWEN_BASE_URL"]);
  });

  it("throws a controlled error when active provider is not configured", () => {
    expect(() => createVisionProvider(config({ qwenApiKey: "" }))).toThrow(VisionProviderError);
  });
});
