import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadData } from "../lib/data.js";
const cachePath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../runtime/mandi-cache.json");
const SOURCE = { label: "Government of India Agmarknet/data.gov.in", url: "https://data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi", last_verified: "2026-11-30" };
const today = () => new Date().toISOString().slice(0, 10);
async function cacheRead() { try { const value = JSON.parse(await readFile(cachePath, "utf8")); return value.day === today() ? value.data : null; } catch { return null; } }
export async function getMandiData() {
  if (process.env.MANDI_MODE === "live" || process.env.DATA_MODE === "live") {
    const cached = await cacheRead(); if (cached) return { ...cached, cached: true };
    if (process.env.AGMARKNET_API_URL) try { const response = await fetch(process.env.AGMARKNET_API_URL, { signal: AbortSignal.timeout(5000), headers: process.env.AGMARKNET_API_KEY ? { "api-key": process.env.AGMARKNET_API_KEY } : {} }); if (!response.ok) throw new Error(`Agmarknet returned ${response.status}`); const payload = await response.json(); const live = { raw_records: payload.records || payload.data || [], as_of: today(), mode: "live", source: SOURCE }; await mkdir(path.dirname(cachePath), { recursive: true }); await writeFile(cachePath, JSON.stringify({ day: today(), data: live }), "utf8"); return live; } catch (error) { const mock = await loadData("mandi-prices.json"); return { ...mock, fallback_reason: error.message }; }
  }
  return loadData("mandi-prices.json");
}
