import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { converse } from "./lib/conversation.js";
import { getSession, updateProfile, deleteSession } from "./lib/session-store.js";
import { listTickets } from "./lib/tickets.js";
import { assertSessionId, json, readJson, RequestError } from "./lib/utils.js";
import { sanitizeProfilePatch } from "./lib/profile.js";

const port = Number(process.env.PORT || 8787);
const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, "../frontend/dist");

const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".wav": "audio/wav", ".webmanifest": "application/manifest+json" };

function pathSessionId(pathname) {
  try {
    return assertSessionId(decodeURIComponent(pathname.split("/").pop()));
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError("Invalid session ID", 400);
  }
}

async function serveStatic(request, response) {
  const pathname = new URL(request.url, `http://${request.headers.host}`).pathname;
  let filename = path.join(webRoot, pathname === "/" ? "index.html" : pathname);
  if (!filename.startsWith(webRoot)) return false;
  try {
    if ((await stat(filename)).isDirectory()) filename = path.join(filename, "index.html");
    const body = await readFile(filename);
    response.writeHead(200, { "Content-Type": mime[path.extname(filename)] || "application/octet-stream", "Cache-Control": pathname === "/sw.js" ? "no-cache" : "public, max-age=3600" });
    response.end(body);
    return true;
  } catch {
    try {
      const body = await readFile(path.join(webRoot, "index.html"));
      response.writeHead(200, { "Content-Type": mime[".html"] });
      response.end(body);
      return true;
    } catch { return false; }
  }
}

const server = http.createServer(async (request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (request.method === "OPTIONS") { response.writeHead(204); return response.end(); }
  const url = new URL(request.url, `http://${request.headers.host}`);
  try {
    if (request.method === "GET" && url.pathname === "/api/health") return json(response, 200, { status: "ok", demo_mode: process.env.DEMO_MODE !== "false", data_mode: process.env.DATA_MODE || "mock" });
    if (request.method === "POST" && (url.pathname === "/converse" || url.pathname === "/api/converse")) return json(response, 200, await converse(await readJson(request)));
    if (request.method === "GET" && url.pathname.startsWith("/api/session/")) {
      const id = pathSessionId(url.pathname);
      const session = getSession(id);
      return json(response, 200, { session_id: session.session_id, profile: session.profile, history: session.history, updated_at: session.updated_at });
    }
    if (request.method === "GET" && url.pathname.startsWith("/api/profile/")) return json(response, 200, getSession(pathSessionId(url.pathname)).profile);
    if (request.method === "PUT" && url.pathname.startsWith("/api/profile/")) {
      const id = pathSessionId(url.pathname);
      return json(response, 200, updateProfile(id, sanitizeProfilePatch(await readJson(request))));
    }
    if (request.method === "DELETE" && url.pathname.startsWith("/api/profile/")) {
      const id = pathSessionId(url.pathname); deleteSession(id); return json(response, 200, { deleted: true });
    }
    if (request.method === "GET" && url.pathname === "/api/admin/tickets") return json(response, 200, { tickets: listTickets() });
    if (request.method === "GET" && await serveStatic(request, response)) return;
    json(response, 404, { error: "Not found" });
  } catch (error) {
    json(response, error.status || 500, { error: error.message || "Internal server error" });
  }
});

server.listen(port, () => console.log(`Kisan Saathi backend listening on http://localhost:${port}`));
