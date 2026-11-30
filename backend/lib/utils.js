export const normalize = (value = "") =>
  value
    .toString()
    .trim()
    .toLocaleLowerCase("en-IN")
    .replace(/[?!.,;:]/g, " ")
    .replace(/\s+/g, " ");

export const containsAny = (text, terms) => terms.some((term) => text.includes(term));

export class RequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "RequestError";
    this.status = status;
  }
}

export function assertSessionId(sessionId) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(sessionId || "")) {
    throw new RequestError("Invalid session ID", 400);
  }
  return sessionId;
}

export function limitSentences(sentences, followUp) {
  const clean = sentences.filter(Boolean).slice(0, 3);
  return followUp ? `${clean.join(" ")} ${followUp}`.trim() : clean.join(" ");
}

export function json(response, status, body) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
  });
  response.end(payload);
}

export async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1_000_000) throw new RequestError("Request too large", 413);
  }
  if (!body) return {};
  try {
    return JSON.parse(body);
  } catch {
    throw new RequestError("Malformed JSON", 400);
  }
}
