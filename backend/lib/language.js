const devanagari = /[\u0900-\u097F]/;

export function detectLanguage(text, requestedLanguage) {
  if (["hi", "en", "bho"].includes(requestedLanguage)) return requestedLanguage;
  return devanagari.test(text || "") ? "hi" : "en";
}

export const labels = {
  hi: {
    askDistrict: "आपका जिला कौन सा है?",
    askCrop: "आप अभी कौन सी फसल उगा रहे हैं?",
    askLand: "आपके पास कितनी एकड़ खेती की जमीन है?",
    unknown: "मैं योजना, मौसम की खेती सलाह और मंडी भाव में मदद कर सकता हूँ।",
    choose: "आप इनमें से किस बारे में जानना चाहते हैं?",
  },
  en: {
    askDistrict: "Which district is your farm in?",
    askCrop: "Which crop are you growing now?",
    askLand: "How many acres of agricultural land do you have?",
    unknown: "I can help with schemes, weather-based crop advice, and mandi prices.",
    choose: "Which one would you like to check?",
  },
};
labels.bho = {
  askDistrict: "रउरा खेत कवना जिला में बा?",
  askCrop: "रउरा अभी कवन फसल उगा रहल बानी?",
  askLand: "रउरा लगे खेती के केतना एकड़ जमीन बा?",
  unknown: "हम योजना, मौसम आधारित खेती सलाह आ मंडी भाव में मदद कर सकेनी।",
  choose: "रउरा एह में से का जाने के चाहत बानी?",
};
