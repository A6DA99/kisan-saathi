import { loadData } from "./data.js";
import { limitSentences } from "./utils.js";
import { getWeather, weatherWarnings } from "../adapters/weather.js";

export function currentSeason(month = new Date().getMonth() + 1) {
  if ([11, 12, 1, 2, 3].includes(month)) return "rabi";
  if ([6, 7, 8, 9, 10].includes(month)) return "kharif";
  return "zaid";
}

function topicFrom(query) {
  if (/sow|plant|बुवाई|बोआई|रोपाई/i.test(query)) return "sowing";
  if (/fertilizer|nutrient|खाद|उर्वरक/i.test(query)) return "fertilizer";
  if (/irrigat|water|सिंचाई|पानी/i.test(query)) return "irrigation";
  if (/pest|insect|disease|spray|कीट|रोग|दवा|छिड़काव/i.test(query)) return "pest";
  return "general";
}

async function context(profile) {
  const soils = await loadData("district-soils.json");
  const districtSoil = soils[profile.district];
  return { season: currentSeason(), soil: profile.soil || districtSoil?.soil || "loam", districtSoil, soilSource: soils.source };
}

export async function getCropAdvice(profile, language, query = "") {
  const crops = await loadData("crop-calendar.json");
  const guidanceData = await loadData("crop-guidance.json");
  const crop = crops.find((item) => item.id === profile.crop) || crops[0];
  const cropGuidance = guidanceData[crop.id];
  const topic = topicFrom(query);
  const weatherResult = await getWeather(profile.district);
  const alerts = weatherWarnings(weatherResult.weather, language);
  const details = await context(profile);
  const hindi = language !== "en";
  const topicText = topic === "general"
    ? (hindi ? `${crop.name_hi} में जलभराव न होने दें। ${crop.demo_advice_hi}` : `For ${crop.name_en}, avoid waterlogging. ${crop.demo_advice_en}`)
    : cropGuidance[`${topic}_${hindi ? "hi" : "en"}`];
  const bhoFollowUp = "रउरा बुवाई, खाद, सिंचाई भा कीट में से कवन सलाह चाहीं?";
  const followUp = language === "en" ? "Would you like sowing, fertilizer, irrigation, or pest guidance?" : language === "bho" ? bhoFollowUp : "क्या बुवाई, खाद, सिंचाई या कीट की सलाह चाहिए?";
  const sources = [weatherResult.source, crop.source, details.soilSource, guidanceData.source];
  const sentences = [...alerts, topicText];
  if (topic === "pest") {
    const safety = await loadData("pesticide-safety.json");
    sentences.push(language === "en" ? safety.general_en : language === "bho" ? "पहिले कीट के पहचान करीं, लेबल के मात्रा मानीं, दस्ताना-मास्क पहिरीं आ आदमी-पशु के दूर राखीं।" : safety.general_hi);
    sources.push(safety.source);
  }
  return { reply: limitSentences(sentences, followUp), topic, weather: weatherResult.weather, weather_mock: weatherResult.mock, fallback_reason: weatherResult.fallback_reason, season: details.season, soil: details.soil, district_soil_note: details.districtSoil?.note, sources };
}

export async function suggestCrops(profile, language) {
  const crops = await loadData("crop-calendar.json");
  const details = await context(profile);
  const hindi = language !== "en";
  const ranked = crops.filter((crop) => crop.seasons.includes(details.season) || crop.seasons.includes("annual")).map((crop) => {
    const reasons = []; let score = 0;
    if (crop.soils.includes(details.soil)) { score += 2; reasons.push(hindi ? "मिट्टी अनुकूल" : "soil match"); }
    if (crop.water === profile.water) { score += 2; reasons.push(hindi ? "पानी अनुकूल" : "water match"); }
    if (crop.seasons.includes(details.season)) { score += 2; reasons.push(hindi ? "मौसम अनुकूल" : "season match"); }
    return { ...crop, score, reasons };
  }).sort((a, b) => b.score - a.score).slice(0, 3);
  const names = ranked.map((crop) => hindi ? crop.name_hi : crop.name_en).join(", ");
  const reply = language === "en"
    ? limitSentences([`${names} best match the ${details.season} season and ${details.soil} soil.`, "Choose after checking seed access, irrigation, and local market demand."], "Which crop plan should I explain?")
    : language === "bho"
      ? limitSentences([`${details.season} मौसम आ ${details.soil} माटी खातिर ${names} ठीक विकल्प हो सकेला।`, "बीज, पानी आ नजदीकी मंडी के मांग देख के आखिरी चुनाव करीं।"], "कवना फसल के पूरा योजना सुने के बा?")
      : limitSentences([`${details.season} मौसम और ${details.soil} मिट्टी के लिए ${names} अच्छे विकल्प हो सकते हैं।`, "अंतिम चुनाव बीज, सिंचाई और स्थानीय मंडी मांग देखकर करें।"], "किस फसल की पूरी योजना सुनेंगे?");
  return { reply, crops: ranked, season: details.season, soil: details.soil, sources: [...ranked.map((crop) => crop.source), details.soilSource] };
}
