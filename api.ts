/** A sentence that can be shown to the person, and the HTTP status that came with it. 0 means there was no answer. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Talks to our own server. The session travels in a cookie that scripts cannot read. */
export async function api<T>(path: string, method: "GET" | "POST" | "PUT" | "DELETE" = "GET", body?: unknown, keepalive = false): Promise<T> {
  let reply: Response;
  try {
    reply = await fetch(`/api/${path}`, {
      method,
      keepalive,
      headers: { "X-BizRadar": "1", ...(body !== undefined && { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ApiError("Could not reach the BizRadar server. Check your connection, then try again.", 0);
  }
  const answer = (await reply.json().catch(() => null)) as (T & { detail?: unknown }) | null;
  if (reply.ok && answer) return answer;
  throw new ApiError(typeof answer?.detail === "string" ? answer.detail : `The BizRadar server had a problem (HTTP ${reply.status}). Try again.`, reply.status);
}
