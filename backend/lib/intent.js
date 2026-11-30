import { containsAny, normalize } from "./utils.js";

const INTENTS = [
  ["human_help", ["person", "human", "call me", "help ticket", "distressed", "crop destroyed", "bahut pareshan", "बात कर", "इंसान", "मदद चाहिए", "बहुत परेशान", "फसल बर्बाद"]],
  ["delete_data", ["delete my data", "remove my data", "मेरा डेटा मिटा", "डेटा हटाओ"]],
  ["price_alert", ["price alert", "notify price", "भाव बताना", "अलर्ट", "सूचना देना"]],
  ["mandi_price", ["mandi", "market price", "price", "rate", "bhav", "bhaw", "bhaav", "भाव", "मंडी", "कीमत"]],
  ["scheme_eligibility", ["scheme", "yojana", "yojna", "eligible", "subsidy", "योजना", "पात्र", "सब्सिडी", "किसान सम्मान"]],
  ["crop_advice", ["weather", "mausam", "spray", "irrigation", "sinchai", "fertilizer", "khad", "pest", "barish", "बारिश", "मौसम", "सिंचाई", "खाद", "कीट", "छिड़काव"]],
  ["crop_suggestion", ["which crop", "suggest crop", "next crop", "कौन सी फसल", "फसल सुझाव", "अगली फसल"]],
  ["profile", ["my profile", "मेरी जानकारी", "profile"]],
];

export function routeIntent(text) {
  const normalized = normalize(text);
  for (const [intent, terms] of INTENTS) {
    if (containsAny(normalized, terms)) return { intent, confidence: 0.93 };
  }
  return { intent: "unknown", confidence: 0.35 };
}
