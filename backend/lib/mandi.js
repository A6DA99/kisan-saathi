import { loadData } from "./data.js";
import { limitSentences } from "./utils.js";
import { getMandiData } from "../adapters/mandi-data.js";

export async function getMandiPrice(profile, language) {
  let data = await getMandiData();
  if (!data.crops) data = { ...(await loadData("mandi-prices.json")), live_records: data.raw_records, source: data.source, mode: "live" };
  const mspData = await loadData("msp.json");
  const crop = data.crops[profile.crop];
  if (!crop) {
    return {
      reply: language === "en"
        ? "This demo does not have mandi prices for your crop. Demo data is currently available for wheat and mustard. Which one would you like to check?"
        : language === "bho"
          ? "एह डेमो में रउरा फसल के मंडी भाव नइखे। अभी गेहूँ आ सरसों के डेमो डेटा बा। कवना फसल के भाव सुने के बा?"
          : "इस डेमो में आपकी फसल का मंडी भाव उपलब्ध नहीं है। अभी गेहूँ और सरसों का डेमो डेटा उपलब्ध है। इनमें से किसका भाव सुनना चाहेंगे?",
      markets: [],
      as_of: data.as_of,
      mock: true,
      available: false,
      sources: [data.source],
    };
  }
  const markets = crop.markets.slice().sort((a, b) => a.distance_km - b.distance_km).slice(0, 3);
  const first = markets[0];
  const msp = mspData.values[profile.crop];
  const difference = msp ? first.modal_price - msp : null;
  const comparisonEn = difference === null ? "" : ` It is ₹${Math.abs(difference)} ${difference >= 0 ? "above" : "below"} the announced MSP of ₹${msp}.`;
  const comparisonHi = difference === null ? "" : ` यह घोषित एमएसपी ${msp} रुपये से ${Math.abs(difference)} रुपये ${difference >= 0 ? "ऊपर" : "नीचे"} है।`;
  const reply = language === "hi"
    ? limitSentences([
        `${first.name_hi} मंडी में ${crop.name_hi} का ${data.mode === "live" ? "नवीनतम" : "डेमो"} मॉडल भाव ${first.modal_price} रुपये प्रति क्विंटल है।${comparisonHi}`,
        `यह ${data.as_of} का मॉक डेटा है और सात दिन का रुझान ${first.trend_hi} है।`,
        "बेचने का फैसला करने से पहले लाइव एगमार्कनेट भाव जाँचें।",
      ], "क्या इसी भाव का अलर्ट लगाऊँ?")
    : language === "bho"
      ? limitSentences([
          `${first.name_hi} मंडी में ${crop.name_hi} के डेमो मॉडल भाव ${first.modal_price} रुपया प्रति क्विंटल बा।${comparisonHi}`,
          `ई ${data.as_of} के मॉक डेटा बा आ सात दिन के रुझान ${first.trend_hi} बा।`,
          "बेचे के फैसला से पहिले लाइव एगमार्कनेट भाव जाँच लीं।",
        ], "एही भाव के अलर्ट लगाईं?")
      : limitSentences([
        `The ${data.mode === "live" ? "latest" : "demo"} modal price for ${crop.name_en} at ${first.name_en} mandi is ₹${first.modal_price} per quintal.${comparisonEn}`,
        `This is mock data dated ${data.as_of}; the seven-day trend is ${first.trend_en}.`,
        "Check the live Agmarknet price before making a sale decision.",
        ], "Should I set an alert for this price?");
  return { reply, markets, as_of: data.as_of, mock: data.mode !== "live", available: true, msp, msp_difference: difference, sources: [data.source, ...(msp ? mspData.sources : [])] };
}
