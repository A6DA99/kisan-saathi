const CROP_ALIASES = new Map([
  ["गेहूं", "wheat"], ["गेहूँ", "wheat"], ["wheat", "wheat"],
  ["धान", "rice"], ["चावल", "rice"], ["rice", "rice"],
  ["सरसों", "mustard"], ["mustard", "mustard"],
  ["चना", "chickpea"], ["chickpea", "chickpea"],
  ["आलू", "potato"], ["potato", "potato"],
  ["मक्का", "maize"], ["corn", "maize"], ["maize", "maize"],
]);

export function extractProfile(text = "") {
  const patch = {};
  const lower = text.toLocaleLowerCase("en-IN");
  for (const [alias, crop] of CROP_ALIASES) {
    const isLatinAlias = /^[a-z-]+$/i.test(alias);
    const found = isLatinAlias
      ? new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(lower)
      : lower.includes(alias);
    if (found) patch.crop = crop;
  }
  const acres = lower.match(/(\d+(?:\.\d+)?)\s*(?:acre|acres|एकड़)/);
  const hectares = lower.match(/(\d+(?:\.\d+)?)\s*(?:hectare|hectares|हेक्टेयर)/);
  const bigha = lower.match(/(\d+(?:\.\d+)?)\s*(?:bigha|बीघा)/);
  const guntha = lower.match(/(\d+(?:\.\d+)?)\s*(?:guntha|gunta|गुंठा|गुंठे)/);
  if (acres) patch.land_acres = Number(acres[1]);
  if (hectares) patch.land_acres = Number((Number(hectares[1]) * 2.47105).toFixed(2));
  if (bigha) patch.land_acres = Number((Number(bigha[1]) * 0.625).toFixed(2));
  if (guntha) patch.land_acres = Number((Number(guntha[1]) * 0.025).toFixed(2));
  const knownDistricts = ["hardoi", "sitapur", "lucknow", "हरदोई", "सीतापुर", "लखनऊ"];
  const district = knownDistricts.find((item) => lower.includes(item));
  if (district) {
    patch.district = { hardoi: "Hardoi", "हरदोई": "Hardoi", sitapur: "Sitapur", "सीतापुर": "Sitapur", lucknow: "Lucknow", "लखनऊ": "Lucknow" }[district];
    patch.state = "Uttar Pradesh";
  }
  return patch;
}

const allowedCrops = new Set(["wheat", "mustard", "chickpea", "potato", "rice", "maize", "pearl-millet", "pigeonpea", "sugarcane", "groundnut"]);
const allowedSoils = new Set(["loam", "clay-loam", "sandy-loam", "clay"]);
const allowedWater = new Set(["low", "medium", "high"]);

export function sanitizeProfilePatch(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const patch = {};
  const cleanText = (value, max = 80) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const name = cleanText(input.name);
  const state = cleanText(input.state);
  const district = cleanText(input.district);
  if (name) patch.name = name;
  if (state) patch.state = state;
  if (district) patch.district = district;
  if (allowedCrops.has(input.crop)) patch.crop = input.crop;
  if (allowedSoils.has(input.soil)) patch.soil = input.soil;
  if (allowedWater.has(input.water)) patch.water = input.water;
  if (typeof input.consent === "boolean") patch.consent = input.consent;
  const land = Number(input.land_acres);
  if (Number.isFinite(land) && land > 0 && land <= 10_000) patch.land_acres = Number(land.toFixed(2));
  return patch;
}
