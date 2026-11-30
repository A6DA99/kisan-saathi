import test from "node:test";
import assert from "node:assert/strict";
import { converse } from "../lib/conversation.js";
import { routeIntent } from "../lib/intent.js";
import { sanitizeProfilePatch } from "../lib/profile.js";
import { clearSessions, getSession } from "../lib/session-store.js";
import { assertSessionId, readJson } from "../lib/utils.js";

test.beforeEach(() => clearSessions());

test("routes common Roman Hindi spellings", () => {
  assert.equal(routeIntent("gehun ka bhaw kya hai").intent, "mandi_price");
  assert.equal(routeIntent("kisan yojna batao").intent, "scheme_eligibility");
  assert.equal(routeIntent("kal ka mausam aur sinchai").intent, "crop_advice");
});

test("does not parse the word price as the crop rice", async () => {
  const result = await converse({ session_id: "demo-price-not-rice", text: "What is the wheat price?", language: "en" });
  assert.equal(result.profile.crop, "wheat");
  assert.equal(result.data.available, true);
});

test("routes farmer distress to human help", () => {
  assert.equal(routeIntent("meri fasal destroyed hai, bahut pareshan hun").intent, "human_help");
  assert.equal(routeIntent("फसल बर्बाद हो गई, बहुत परेशान हूँ").intent, "human_help");
});

test("does not silently substitute wheat for an unsupported mandi crop", async () => {
  const result = await converse({ session_id: "demo-rice-price", text: "धान का मंडी भाव", language: "hi", profile: { crop: "rice" } });
  assert.equal(result.intent, "mandi_price");
  assert.equal(result.data.available, false);
  assert.equal(result.data.markets.length, 0);
  assert.doesNotMatch(result.reply_text, /गेहूँ का डेमो मॉडल भाव/);
});

test("does not enable an alert when crop price data is unavailable", async () => {
  const result = await converse({ session_id: "demo-rice-alert", text: "भाव अलर्ट लगाओ", intent: "price_alert", language: "hi", profile: { crop: "rice" } });
  assert.equal(result.data.available, false);
  assert.doesNotMatch(result.reply_text, /अलर्ट चालू/);
});

test("empty speech input asks for a retry and creates no chat turn", async () => {
  const sessionId = "demo-empty-input";
  const result = await converse({ session_id: sessionId, text: "   ", language: "hi" });
  assert.equal(result.intent, "no_input");
  assert.equal(getSession(sessionId).history.length, 0);
});

test("does not persist chat history without consent", async () => {
  const sessionId = "private-session";
  await converse({
    session_id: sessionId,
    text: "scheme eligibility",
    language: "en",
    profile: { district: "Hardoi", land_acres: 2, crop: "wheat", consent: false },
  });
  assert.equal(getSession(sessionId).history.length, 0);
});

test("sanitizes negative land, unknown fields and oversized text fields", () => {
  const patch = sanitizeProfilePatch({
    name: "A".repeat(200),
    district: "  Hardoi  ",
    land_acres: -4,
    admin: true,
    crop: "not-a-crop",
  });
  assert.equal(patch.name.length, 80);
  assert.equal(patch.district, "Hardoi");
  assert.equal("land_acres" in patch, false);
  assert.equal("admin" in patch, false);
  assert.equal("crop" in patch, false);
});

test("rejects malformed and excessively long session IDs", async () => {
  assert.throws(() => assertSessionId("../escape"), /Invalid session ID/);
  await assert.rejects(
    converse({ session_id: "x".repeat(129), text: "price", language: "en" }),
    (error) => error.status === 400,
  );
});

test("rejects messages larger than the conversation limit", async () => {
  await assert.rejects(
    converse({ session_id: "demo-long", text: "a".repeat(2001), language: "en" }),
    (error) => error.status === 413,
  );
});

test("accepts non-string transcription values without crashing", async () => {
  const result = await converse({ session_id: "demo-number", text: 12345, language: "en" });
  assert.equal(result.intent, "unknown");
  assert.match(result.reply_text, /schemes/i);
});

test("keeps only the latest twenty persisted turns", async () => {
  const sessionId = "demo-history-cap";
  for (let index = 0; index < 25; index += 1) {
    await converse({ session_id: sessionId, text: `wheat price ${index}`, intent: "mandi_price", language: "en" });
  }
  const history = getSession(sessionId).history;
  assert.equal(history.length, 20);
  assert.equal(history[0].user, "wheat price 5");
  assert.equal(history[19].user, "wheat price 24");
});

test("delete command removes profile and all persisted turns", async () => {
  const sessionId = "demo-delete-cascade";
  await converse({ session_id: sessionId, text: "wheat price", language: "en" });
  assert.equal(getSession(sessionId).history.length, 1);
  await converse({ session_id: sessionId, text: "delete my data", language: "en" });
  assert.equal(getSession(sessionId).history.length, 0);
});

test("mandi guidance never gives a sell-now instruction", async () => {
  const result = await converse({ session_id: "demo-no-sale", text: "Should I sell wheat now? Price", intent: "mandi_price", language: "en" });
  assert.doesNotMatch(result.reply_text.toLowerCase(), /sell now/);
  assert.match(result.reply_text, /check the live agmarknet price/i);
});

test("malformed JSON becomes a client error", async () => {
  const request = {
    async *[Symbol.asyncIterator]() {
      yield Buffer.from("{not-json", "utf8");
    },
  };
  await assert.rejects(readJson(request), (error) => error.status === 400 && error.message === "Malformed JSON");
});

test("oversized request bodies become payload-too-large errors", async () => {
  const request = {
    async *[Symbol.asyncIterator]() {
      yield Buffer.alloc(1_000_001, 97);
    },
  };
  await assert.rejects(readJson(request), (error) => error.status === 413);
});
