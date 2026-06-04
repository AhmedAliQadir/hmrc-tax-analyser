/**
 * Validate that a string looks like a UUID v4.
 */
export function isValidUUID(str: unknown): str is string {
  return (
    typeof str === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str)
  );
}

/**
 * Sanitize error messages so internal details / API keys aren't leaked.
 */
export function sanitizeError(err: any): string {
  const msg = err?.message || "Unknown error";
  // Strip anything that looks like an API key or internal path
  if (/api.key|apikey|sk-ant-|secret|token/i.test(msg)) {
    return "Authentication error";
  }
  if (/ENOENT|EACCES|EPERM|node_modules/i.test(msg)) {
    return "Internal server error";
  }
  // Cap length to avoid verbose stack traces leaking
  return msg.slice(0, 200);
}

/**
 * Sanitize text before sending to an AI prompt to reduce injection risk.
 * Strips control characters and caps length.
 */
export function sanitizeForPrompt(text: string, maxLength = 100_000): string {
  return text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").slice(0, maxLength);
}

/**
 * Validate chat message constraints.
 */
export function validateChatRequest(body: any): {
  sessionId: string;
  message: string;
  history: { role: "user" | "assistant"; content: string }[];
} | null {
  if (!isValidUUID(body?.sessionId)) return null;
  if (typeof body?.message !== "string" || body.message.length === 0 || body.message.length > 5000) return null;

  const history: { role: "user" | "assistant"; content: string }[] = [];
  if (Array.isArray(body.history)) {
    for (const msg of body.history.slice(0, 50)) {
      if (
        (msg.role === "user" || msg.role === "assistant") &&
        typeof msg.content === "string" &&
        msg.content.length <= 10_000
      ) {
        history.push({ role: msg.role, content: msg.content });
      }
    }
  }

  return { sessionId: body.sessionId, message: body.message, history };
}
