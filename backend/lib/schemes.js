import { loadData } from "./data.js";
import { limitSentences } from "./utils.js";
import { evaluateScheme } from "./scheme-rule-engine.js";

export async function checkSchemeEligibility(profile, language) {
  const schemes = await loadData("schemes.json");
  const matches = schemes
    .map((scheme) => ({ ...scheme, ...evaluateScheme(scheme, profile) }))
    .filter((item) => item.status !== "not_eligible")
    .sort((a, b) => (a.status === "possible" ? 0 : 1) - (b.status === "possible" ? 0 : 1))
    .slice(0, 5);

  const names = matches.map((item) => item.name).join(", ");
  const reply = language === "hi"
    ? limitSentences([
        `आपकी जानकारी के आधार पर ${names} उपयोगी हो सकती हैं।`,
        "अंतिम पात्रता राज्य के रिकॉर्ड और मौसमी अधिसूचना से तय होगी।",
        "किसी को ओटीपी या आवेदन शुल्क न दें।",
      ], "क्या मैं जरूरी दस्तावेज बताऊँ?")
    : language === "bho"
      ? limitSentences([
          `रउरा जानकारी के हिसाब से ${names} काम के हो सकेला।`,
          "आखिरी पात्रता राज्य के रिकॉर्ड आ मौसमी सूचना से तय होई।",
          "केहू के ओटीपी मत दीं आ गैर-सरकारी फीस मत भरीं।",
        ], "जरूरी कागज बताईं?")
      : limitSentences([
        `Based on your profile, ${names} may be relevant.`,
        "Final eligibility depends on state records and the seasonal notification.",
        "Never share an OTP or pay an unofficial application fee.",
        ], "Would you like the required documents?");

  return { reply, items: matches, sources: matches.map(({ source }) => source) };
}
