import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const root = "D:\\kisan-saathi\\demo-video";
const captureDir = path.join(root, "captures");
const profileDir = path.join(root, "work", `edge-profile-${Date.now()}`);
const port = 9333;

await mkdir(captureDir, { recursive: true });
await mkdir(profileDir, { recursive: true });

const browser = spawn(edge, [
  "--headless=new",
  "--disable-gpu",
  "--hide-scrollbars",
  "--no-first-run",
  "--disable-features=msEdgeSidebarV2",
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profileDir}`,
  "--window-size=1440,900",
  "about:blank",
], { stdio: "ignore" });

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForTarget() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await response.json();
      const target = targets.find((item) => item.type === "page");
      if (target?.webSocketDebuggerUrl) return target.webSocketDebuggerUrl;
    } catch {}
    await delay(200);
  }
  throw new Error("Edge DevTools endpoint did not become ready");
}

const socket = new WebSocket(await waitForTarget());
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

let nextId = 1;
const pending = new Map();
socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (!message.id) return;
  const handler = pending.get(message.id);
  if (!handler) return;
  pending.delete(message.id);
  if (message.error) handler.reject(new Error(message.error.message));
  else handler.resolve(message.result);
});

function cdp(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  return cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
}

async function navigate(url, waitMs = 1800) {
  await cdp("Page.navigate", { url });
  await delay(waitMs);
}

async function screenshot(name) {
  const result = await cdp("Page.captureScreenshot", { format: "png", fromSurface: true });
  await writeFile(path.join(captureDir, name), Buffer.from(result.data, "base64"));
}

async function post(sessionId, text, intent) {
  const response = await fetch("http://localhost:8787/api/converse", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId, text, intent, language: "en" }),
  });
  if (!response.ok) throw new Error(`Conversation request failed: ${response.status}`);
  return response.json();
}

async function showSession(sessionId, name, notification = null) {
  await navigate("http://localhost:8787", 800);
  await evaluate(`localStorage.setItem("kisan-session", ${JSON.stringify(sessionId)});
    ${notification ? `localStorage.setItem("kisan-notifications", ${JSON.stringify(JSON.stringify([notification]))});` : "localStorage.removeItem(\"kisan-notifications\");"}
    location.reload();`);
  await delay(2200);
  await evaluate(`Array.from(document.querySelectorAll("button")).find((button) => button.textContent.trim() === "EN")?.click();`);
  await delay(700);
  await screenshot(name);
}

async function slide(name, eyebrow, title, subtitle, items = []) {
  await navigate("about:blank", 200);
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;width:1440px;height:900px;overflow:hidden;background:radial-gradient(circle at 82% 18%,#315f46 0,#123f2b 35%,#082b1e 72%);color:#fff;font-family:'Segoe UI',Arial,sans-serif}
    .grain{position:absolute;inset:0;opacity:.09;background-image:linear-gradient(115deg,transparent 40%,#fff 41%,transparent 42%);background-size:19px 19px}
    main{position:relative;height:100%;padding:100px 110px;display:flex;flex-direction:column;justify-content:center}.mark{width:82px;height:82px;border-radius:24px;background:#f5ba39;color:#123f2b;display:grid;place-items:center;font-size:46px;font-weight:800;box-shadow:0 20px 55px #0005}.eyebrow{margin-top:34px;color:#a9d8bd;font-size:18px;letter-spacing:.22em;text-transform:uppercase}.title{max-width:1080px;margin:14px 0 18px;font-size:72px;line-height:1.06;letter-spacing:-.035em}.subtitle{max-width:920px;color:#dbe9e1;font-size:28px;line-height:1.45}.items{display:flex;gap:18px;margin-top:40px}.item{padding:14px 20px;border:1px solid #ffffff38;border-radius:999px;background:#ffffff10;color:#eff8f1;font-size:18px}.accent{color:#f5ba39}.foot{position:absolute;left:110px;bottom:48px;color:#9fc3ad;letter-spacing:.12em;font-size:13px;text-transform:uppercase}
  </style></head><body><div class="grain"></div><main><div class="mark">क</div><div class="eyebrow">${eyebrow}</div><div class="title">${title}</div><div class="subtitle">${subtitle}</div><div class="items">${items.map((item) => `<div class="item">${item}</div>`).join("")}</div><div class="foot">Kisan Saathi · Hackathon MVP · Docker-ready</div></main></body></html>`;
  await evaluate(`document.open(); document.write(${JSON.stringify(html)}); document.close();`);
  await delay(400);
  await screenshot(name);
}

try {
  await cdp("Page.enable");
  await cdp("Runtime.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  await slide("01-intro.png", "Voice-first farmer assistance", "Clear answers. <span class=\"accent\">In the farmer's language.</span>", "Schemes, crop guidance, mandi prices, alerts and human support in one simple conversation.", ["Hindi + Bhojpuri + English", "Consent-first", "Source-backed"]);

  const stamp = Date.now().toString(36);
  const home = `demo-video-home-${stamp}`;
  await showSession(home, "02-home.png");
  await evaluate(`Array.from(document.querySelectorAll("button")).find((button) => button.textContent.includes("My profile"))?.click();`);
  await delay(500);
  await screenshot("03-profile.png");

  const scheme = `demo-video-scheme-${stamp}`;
  await post(scheme, "Which government schemes fit my farm?", "scheme_eligibility");
  await showSession(scheme, "04-schemes.png");

  const crop = `demo-video-crop-${stamp}`;
  await post(crop, "Should I spray my wheat today?", "crop_advice");
  await showSession(crop, "05-crop.png");

  const mandi = `demo-video-mandi-${stamp}`;
  await post(mandi, "Tell me today's wheat mandi price", "mandi_price");
  await showSession(mandi, "06-mandi.png");
  const alert = await post(mandi, "Save a price alert for wheat", "price_alert");
  await showSession(mandi, "07-alert.png", { id: "demo-alert", text: alert.reply_text, at: Date.now() });

  const help = `demo-video-help-${stamp}`;
  await post(help, "I want to talk to a person", "human_help");
  await showSession(help, "08-help.png");
  await navigate("http://localhost:8787/admin", 2000);
  await screenshot("09-admin.png");

  await slide("10-outro.png", "Ready for the demo", "One command. <span class=\"accent\">A complete farmer journey.</span>", "Run with Docker Compose, ask by voice or text, and show every answer with its evidence and saved session history.", ["48 automated tests", "Persistent SQLite sessions", "Responsive web app"]);
} finally {
  socket.close();
  browser.kill();
}

console.log(`Captured demo scenes in ${captureDir}`);
