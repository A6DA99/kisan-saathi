import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DEMO_PROFILE = {
  name: "राम",
  state: "Uttar Pradesh",
  district: "Hardoi",
  land_acres: 2.5,
  crop: "wheat",
  soil: "loam",
  water: "medium",
  consent: true,
};

const here = path.dirname(fileURLToPath(import.meta.url));
const isTest = Boolean(process.env.NODE_TEST_CONTEXT) || process.argv.some((value) => value.includes("test"));
const databasePath = process.env.KISAN_DB_PATH || (isTest
  ? path.join(os.tmpdir(), `kisan-saathi-test-${process.pid}.db`)
  : path.resolve(here, "../runtime/kisan-saathi.db"));

mkdirSync(path.dirname(databasePath), { recursive: true });
const database = new DatabaseSync(databasePath);
database.exec("PRAGMA foreign_keys = ON");
database.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    session_id TEXT PRIMARY KEY,
    profile_json TEXT NOT NULL,
    failures INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    user_text TEXT NOT NULL,
    assistant_text TEXT NOT NULL,
    intent TEXT NOT NULL,
    sources_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS messages_session_id_id ON messages(session_id, id);
  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL, name TEXT NOT NULL, district TEXT NOT NULL,
    crop TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS price_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL, crop TEXT NOT NULL, district TEXT NOT NULL,
    target_price INTEGER, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL,
    UNIQUE(session_id, crop, district)
  );
`);

const selectSession = database.prepare("SELECT * FROM sessions WHERE session_id = ?");
const insertSession = database.prepare("INSERT INTO sessions (session_id, profile_json, failures, updated_at) VALUES (?, ?, 0, ?)");
const updateSession = database.prepare("UPDATE sessions SET profile_json = ?, updated_at = ? WHERE session_id = ?");
const selectHistory = database.prepare(`
  SELECT id, user_text, assistant_text, intent, sources_json, created_at
  FROM messages WHERE session_id = ? ORDER BY id DESC LIMIT 20
`);
const insertMessage = database.prepare(`
  INSERT INTO messages (session_id, user_text, assistant_text, intent, sources_json, created_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);
const deleteSessionStatement = database.prepare("DELETE FROM sessions WHERE session_id = ?");
const deleteTicketsStatement = database.prepare("DELETE FROM tickets WHERE session_id = ?");
const deleteAlertsStatement = database.prepare("DELETE FROM price_alerts WHERE session_id = ?");

function initialProfile(sessionId) {
  return sessionId.startsWith("demo") ? { ...DEMO_PROFILE } : { consent: false };
}

function ensureSession(sessionId) {
  let row = selectSession.get(sessionId);
  if (!row) {
    const now = new Date().toISOString();
    insertSession.run(sessionId, JSON.stringify(initialProfile(sessionId)), now);
    row = selectSession.get(sessionId);
  }
  return row;
}

export function getSession(sessionId) {
  const row = ensureSession(sessionId);
  const history = selectHistory.all(sessionId).reverse().map((message) => ({
    id: message.id,
    user: message.user_text,
    assistant: message.assistant_text,
    intent: message.intent,
    sources: JSON.parse(message.sources_json || "[]"),
    at: message.created_at,
  }));
  return {
    session_id: row.session_id,
    profile: JSON.parse(row.profile_json),
    history,
    failures: row.failures,
    updated_at: row.updated_at,
  };
}

export function updateProfile(sessionId, patch) {
  const session = getSession(sessionId);
  const profile = { ...session.profile, ...patch };
  updateSession.run(JSON.stringify(profile), new Date().toISOString(), sessionId);
  return profile;
}

export function addHistory(sessionId, turn) {
  ensureSession(sessionId);
  insertMessage.run(
    sessionId,
    turn.user || "",
    turn.assistant || "",
    turn.intent || "unknown",
    JSON.stringify(turn.sources || []),
    new Date().toISOString(),
  );
  database.prepare("UPDATE sessions SET updated_at = ? WHERE session_id = ?").run(new Date().toISOString(), sessionId);
  database.prepare(`
    DELETE FROM messages
    WHERE session_id = ? AND id NOT IN (
      SELECT id FROM messages WHERE session_id = ? ORDER BY id DESC LIMIT 20
    )
  `).run(sessionId, sessionId);
}

export function deleteSession(sessionId) {
  database.exec("BEGIN");
  try {
    deleteTicketsStatement.run(sessionId);
    deleteAlertsStatement.run(sessionId);
    const deleted = deleteSessionStatement.run(sessionId).changes > 0;
    database.exec("COMMIT");
    return deleted;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function clearSessions() {
  database.exec("DELETE FROM messages; DELETE FROM sessions; DELETE FROM tickets; DELETE FROM price_alerts;");
}

export function createSupportTicket(session) {
  const result = database.prepare(`INSERT INTO tickets (session_id,name,district,crop,status,created_at) VALUES (?,?,?,?,?,?)`)
    .run(session.session_id, session.profile.name || "Unknown", session.profile.district || "Unknown", session.profile.crop || "Unknown", "open", new Date().toISOString());
  return database.prepare("SELECT * FROM tickets WHERE id = ?").get(result.lastInsertRowid);
}

export function listSupportTickets() {
  return database.prepare("SELECT * FROM tickets ORDER BY id DESC").all().map((ticket) => ({ ...ticket, id: `KS-${1000 + Number(ticket.id)}` }));
}

export function savePriceAlert(sessionId, profile, targetPrice = null) {
  database.prepare(`INSERT INTO price_alerts (session_id,crop,district,target_price,active,created_at) VALUES (?,?,?,?,1,?)
    ON CONFLICT(session_id,crop,district) DO UPDATE SET target_price=excluded.target_price,active=1,created_at=excluded.created_at`)
    .run(sessionId, profile.crop, profile.district, targetPrice, new Date().toISOString());
  return database.prepare("SELECT * FROM price_alerts WHERE session_id=? AND crop=? AND district=?").get(sessionId, profile.crop, profile.district);
}

export function listPriceAlerts(sessionId) {
  return database.prepare("SELECT * FROM price_alerts WHERE session_id=? AND active=1 ORDER BY id DESC").all(sessionId);
}

export function getDatabasePath() {
  return databasePath;
}
