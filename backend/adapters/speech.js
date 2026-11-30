import { RequestError } from "../lib/utils.js";
export function validateAudio(audio) {
  if (!audio) return null;
  if (typeof audio !== "object" || typeof audio.base64 !== "string") throw new RequestError("Invalid audio payload", 400);
  if (audio.base64.length > 2_800_000) throw new RequestError("Audio is too large", 413);
  if (audio.sample_rate !== 16000 || audio.channels !== 1) throw new RequestError("Audio must be 16 kHz mono", 400);
  if (!/^(audio\/wav|audio\/webm)/.test(audio.mime_type || "")) throw new RequestError("Unsupported audio format", 415);
  return audio;
}
export async function transcribeAudio(audio, language) {
  validateAudio(audio);
  if (!process.env.STT_API_URL) return null;
  const response = await fetch(process.env.STT_API_URL, { method:"POST", signal:AbortSignal.timeout(8000), headers:{"Content-Type":"application/json",...(process.env.STT_API_KEY?{Authorization:`Bearer ${process.env.STT_API_KEY}`}:{})}, body:JSON.stringify({audio,language}) });
  if (!response.ok) throw new RequestError("Speech service unavailable", 503);
  const result = await response.json(); return String(result.text || result.transcript || "").trim() || null;
}
export function replyAudio(language) { return language === "en" ? "/audio/backup-en.wav" : "/audio/backup-hi.wav"; }
