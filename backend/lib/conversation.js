import { getSession, updateProfile, addHistory, deleteSession, savePriceAlert } from "./session-store.js";
import { extractProfile, sanitizeProfilePatch } from "./profile.js";
import { detectLanguage, labels } from "./language.js";
import { routeIntent } from "./intent.js";
import { checkSchemeEligibility } from "./schemes.js";
import { getCropAdvice, suggestCrops } from "./crop-advice-v3.js";
import { getMandiPrice } from "./mandi.js";
import { createTicket } from "./tickets.js";
import { assertSessionId, RequestError } from "./utils.js";
import { transcribeAudio, validateAudio, replyAudio } from "../adapters/speech.js";
import { guardReplyNumbers } from "./number-verifier.js";

const required = {
  scheme_eligibility: ["district", "land_acres"],
  crop_advice: ["district", "crop"],
  crop_suggestion: ["district"],
  mandi_price: ["district", "crop"],
  price_alert: ["district", "crop"],
};

function askFor(field, language) {
  return { district: labels[language].askDistrict, crop: labels[language].askCrop, land_acres: labels[language].askLand }[field];
}

export async function converse(input) {
  const sessionId = assertSessionId(input.session_id || `web-${Date.now()}`);
  validateAudio(input.audio);
  let text = String(input.text ?? "").trim();
  if (!text && input.audio) text = await transcribeAudio(input.audio, input.language) || "";
  if (text.length > 2_000) throw new RequestError("Message is too long", 413);
  const language = detectLanguage(text, input.language);
  let session = getSession(sessionId);
  const patch = sanitizeProfilePatch({ ...extractProfile(text), ...(input.profile || {}) });
  const effectiveProfile = { ...session.profile, ...patch };
  if (effectiveProfile.consent && Object.keys(patch).length) {
    updateProfile(sessionId, patch);
    session = getSession(sessionId);
  } else {
    session = { ...session, profile: effectiveProfile };
  }
  if (!text && !input.intent) {
    return {
      session_id: sessionId,
      reply_text: language === "en" ? "I did not hear anything. Please try again." : language === "bho" ? "आवाज सुनाई ना पड़ल। फेर से बोलीं।" : "मुझे आवाज़ सुनाई नहीं दी। कृपया फिर से बोलें।",
      reply_audio: replyAudio(language),
      language,
      intent: "no_input",
      confidence: 0,
      sources: [],
      profile: session.profile,
      demo_mode: true,
      number_verified: true,
    };
  }
  const { intent, confidence } = input.intent ? { intent: input.intent, confidence: 1 } : routeIntent(text);
  const remember = (turn) => {
    if (session.profile.consent) addHistory(sessionId, turn);
  };

  if (intent === "delete_data") {
    deleteSession(sessionId);
    return { session_id: sessionId, reply_text: language === "en" ? "Your session, profile, alerts, tickets, and chat data have been deleted." : language === "bho" ? "रउरा सत्र, प्रोफाइल, अलर्ट, टिकट आ बातचीत के डेटा मिटा दिहल गइल बा।" : "आपका सत्र, प्रोफाइल, अलर्ट, टिकट और चैट डेटा मिटा दिया गया है।", reply_audio: replyAudio(language), language, intent, sources: [], profile: {}, number_verified: true };
  }

  const missing = (required[intent] || []).find((field) => !session.profile[field]);
  if (missing) {
    const reply = askFor(missing, language);
    remember({ user: text, assistant: reply, intent, sources: [] });
    return { session_id: sessionId, reply_text: reply, reply_audio: replyAudio(language), language, intent: "collect_profile", missing_field: missing, sources: [], profile: session.profile, confidence, number_verified: true };
  }

  let result;
  if (intent === "scheme_eligibility") result = await checkSchemeEligibility(session.profile, language);
  else if (intent === "crop_advice") result = await getCropAdvice(session.profile, language, text);
  else if (intent === "crop_suggestion") result = await suggestCrops(session.profile, language);
  else if (intent === "mandi_price") result = await getMandiPrice(session.profile, language);
  else if (intent === "price_alert") {
    const price = await getMandiPrice(session.profile, language);
    if (!price.available) result = price;
    else { const alert = savePriceAlert(sessionId, session.profile, price.markets?.[0]?.modal_price); result = { ...price, alert, reply: language === "en" ? "Your price alert is saved. This device will show an in-app notification when a new price is checked." : language === "bho" ? "रउरा भाव अलर्ट सहेजा गइल बा। नया भाव जाँचला पर एह फोन में सूचना आई।" : "आपका भाव अलर्ट सहेज लिया गया है। नया भाव जाँचने पर इस फोन में सूचना दिखेगी।" }; }
  }
  else if (intent === "human_help") result = createTicket(session, language);
  else if (intent === "profile") result = { reply: language === "en" ? `Your saved district is ${session.profile.district || "not provided"}, crop is ${session.profile.crop || "not provided"}, and land is ${session.profile.land_acres || "not provided"} acres. Would you like to change it?` : language === "bho" ? `रउरा जिला ${session.profile.district || "नाहीं बतावल"}, फसल ${session.profile.crop || "नाहीं बतावल"}, आ जमीन ${session.profile.land_acres || "नाहीं बतावल"} एकड़ दर्ज बा। एकरा में बदलाव करे के बा?` : `आपका जिला ${session.profile.district || "नहीं बताया"}, फसल ${session.profile.crop || "नहीं बताई"}, और जमीन ${session.profile.land_acres || "नहीं बताई"} एकड़ दर्ज है। क्या इसमें बदलाव करना है?`, sources: [] };
  else result = { reply: `${labels[language].unknown} ${labels[language].choose}`, sources: [] };

  const guarded = guardReplyNumbers(result.reply, result, session.profile, language);
  remember({ user: text, assistant: guarded.reply, intent, sources: result.sources || [] });
  return {
    session_id: sessionId,
    reply_text: guarded.reply,
    reply_audio: replyAudio(language),
    language,
    intent,
    confidence,
    sources: result.sources || [],
    profile: session.profile,
    data: Object.fromEntries(Object.entries(result).filter(([key]) => !["reply", "sources"].includes(key))),
    demo_mode: true,
    number_verified: guarded.verification.verified,
    number_verification: guarded.verification,
  };
}
