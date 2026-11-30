import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("..", import.meta.url));
const frontendRoot = fileURLToPath(new URL("../frontend", import.meta.url));
const viteCli = fileURLToPath(new URL("../frontend/node_modules/vite/bin/vite.js", import.meta.url));

const processes = [
  spawn(process.execPath, ["backend/server.js"], { cwd: projectRoot, stdio: "inherit" }),
  spawn(process.execPath, [viteCli, "--host", "0.0.0.0"], { cwd: frontendRoot, stdio: "inherit" }),
];

const shutdown = () => {
  for (const child of processes) child.kill();
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
for (const child of processes) {
  child.on("error", (error) => {
    console.error(error.message);
    shutdown();
    process.exitCode = 1;
  });
  child.on("exit", (code) => {
    if (code && code !== 0) process.exitCode = code;
  });
}
