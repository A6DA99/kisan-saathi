import test from "node:test";
import assert from "node:assert/strict";
import { converse } from "../lib/conversation.js";
import { routeIntent } from "../lib/intent.js";
import { extractProfile } from "../lib/profile.js";
import { clearSessions, getSession } from "../lib/session-store.js";

test.beforeEach(() => clearSessions());

test("routes a Hindi scheme question", () => {
  assert.equal(routeIntent("मेरे लिए कौन सी योजना है").intent, "scheme_eligibility");
});

test("routes a code-mixed mandi question", () => {
  assert.equal(routeIntent("गेहूँ ka mandi भाव batao").intent, "mandi_price");
});

test("normalizes local crop names and hectares", () => {
  const profile = extractProfile("मेरे पास 2 hectare है और गेहूँ उगाता हूँ");
  assert.equal(profile.crop, "wheat");
  assert.equal(profile.land_acres, 4.94);
});

test("asks for one missing profile field at a time", async () => {
  const result = await converse({ session_id: "new-farmer", text: "योजना बताओ", language: "hi" });
  assert.equal(result.intent, "collect_profile");
  assert.equal(result.missing_field, "district");
});

test("returns source-backed Hindi scheme guidance for demo farmer", async () => {
  const result = await converse({ session_id: "demo-scheme", text: "मेरे लिए कौन सी योजना है", language: "hi" });
  assert.equal(result.intent, "scheme_eligibility");
  assert.match(result.reply_text, /PM-KISAN/);
  assert.ok(result.sources.length >= 3);
});

test("weather advice blocks spraying when rain exceeds threshold", async () => {
  const result = await converse({ session_id: "demo-weather", text: "आज छिड़काव करूँ", language: "hi" });
  assert.equal(result.intent, "crop_advice");
  assert.match(result.reply_text, /छिड़काव न करें/);
  assert.equal(result.data.weather.rain_48h_mm, 14);
});

test("suggests three crops with reasons data", async () => {
  const result = await converse({ session_id: "demo-crops", text: "कौन सी फसल लगाऊँ", language: "hi" });
  assert.equal(result.intent, "crop_suggestion");
  assert.equal(result.data.crops.length, 3);
});

test("mandi reply labels mock data and its date", async () => {
  const result = await converse({ session_id: "demo-mandi", text: "गेहूँ का मंडी भाव", language: "hi" });
  assert.equal(result.intent, "mandi_price");
  assert.match(result.reply_text, /2026-11-30/);
  assert.match(result.reply_text, /मॉक डेटा/);
  assert.equal(result.data.markets.length, 3);
});

test("mandi conversation is saved in session history with its source", async () => {
  const sessionId = "demo-mandi-history";
  await converse({ session_id: sessionId, text: "गेहूँ का मंडी भाव", language: "hi" });
  const session = getSession(sessionId);
  assert.equal(session.history.length, 1);
  assert.equal(session.history[0].intent, "mandi_price");
  assert.match(session.history[0].user, /मंडी भाव/);
  assert.ok(session.history[0].sources.length >= 1);
});

test("creates a human-help ticket", async () => {
  const result = await converse({ session_id: "demo-help", text: "मुझे व्यक्ति से बात करनी है", language: "hi" });
  assert.equal(result.intent, "human_help");
  assert.match(result.reply_text, /KS-\d+/);
  assert.equal(result.data.ticket.status, "open");
});

test("deletes session data on voice command", async () => {
  const result = await converse({ session_id: "demo-delete", text: "मेरा डेटा मिटाओ", language: "hi" });
  assert.equal(result.intent, "delete_data");
  assert.deepEqual(result.profile, {});
});

test("English flow returns English crop guidance", async () => {
  const result = await converse({ session_id: "demo-english", text: "Should I spray my wheat today?", language: "en" });
  assert.equal(result.language, "en");
  assert.match(result.reply_text, /do not spray now/i);
});
