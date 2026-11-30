import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (name) => readFile(path.join(root, name), "utf8");

test("Docker image builds the frontend and runs the API as non-root", async () => {
  const dockerfile = await read("Dockerfile");
  assert.match(dockerfile, /FROM node:24-bookworm-slim AS frontend-builder/);
  assert.match(dockerfile, /npm ci --prefix frontend/);
  assert.match(dockerfile, /COPY --from=frontend-builder \/app\/frontend\/dist \.\/frontend\/dist/);
  assert.match(dockerfile, /USER node/);
  assert.match(dockerfile, /HEALTHCHECK[\s\S]*\/api\/health/);
  assert.match(dockerfile, /CMD \["node", "backend\/server\.js"\]/);
});

test("Compose publishes the app, persists SQLite, and checks health", async () => {
  const compose = await read("docker-compose.yml");
  assert.match(compose, /\$\{APP_PORT:-8787\}:8787/);
  assert.match(compose, /KISAN_DB_PATH: \/app\/backend\/runtime\/kisan-saathi\.db/);
  assert.match(compose, /kisan_saathi_data:\/app\/backend\/runtime/);
  assert.match(compose, /healthcheck:[\s\S]*\/api\/health/);
});

test("README documents every Compose environment variable and API key", async () => {
  const [compose, readme, example] = await Promise.all([read("docker-compose.yml"), read("README.md"), read(".env.example")]);
  const variables = [...compose.matchAll(/\$\{([A-Z0-9_]+)(?::-[^}]*)?\}/g)].map((match) => match[1]);
  for (const variable of new Set(variables)) {
    assert.match(readme, new RegExp(`\\b${variable}\\b`), `${variable} is missing from README`);
    assert.match(example, new RegExp(`^#? ?${variable}=`, "m"), `${variable} is missing from .env.example`);
  }
});

test("single demo launcher starts Docker, Compose, health check, and browser", async () => {
  const [launcher, readme] = await Promise.all([read("launch-demo.ps1"), read("README.md")]);
  assert.match(launcher, /Find-DockerCli/);
  assert.match(launcher, /Find-DockerDesktop/);
  assert.match(launcher, /"compose", "up", "-d", "--wait"/);
  assert.match(launcher, /Invoke-RestMethod -Uri \$healthUrl/);
  assert.match(launcher, /Start-Process \$appUrl/);
  assert.match(launcher, /if \(\$Stop\)/);
  assert.match(readme, /launch-demo\.ps1/);
});
