import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const dataRoot = path.resolve(here, "../../data");
const cache = new Map();

export async function loadData(filename) {
  if (!cache.has(filename)) {
    cache.set(filename, JSON.parse(await readFile(path.join(dataRoot, filename), "utf8")));
  }
  return cache.get(filename);
}
