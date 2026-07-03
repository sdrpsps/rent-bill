export type JsonFailure = {
  ok: false;
  error: string;
  details?: unknown;
};

export function toJsonFailure(error: unknown): JsonFailure {
  if (error instanceof Error) {
    const details = typeof error === "object" && error !== null && "details" in error ? error.details : undefined;
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    const provider =
      typeof error === "object" && error !== null && "provider" in error ? error.provider : undefined;

    return {
      ok: false,
      error: error.message,
      ...(typeof code === "string" ? { code } : {}),
      ...(typeof provider === "string" ? { provider } : {}),
      ...(details !== undefined ? { details } : {})
    };
  }
  return { ok: false, error: "Unknown error" };
}
