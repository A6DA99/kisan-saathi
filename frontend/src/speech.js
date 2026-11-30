const ENGLISH_ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const ENGLISH_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const HINDI_SMALL = [
  "शून्य", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ",
  "दस", "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस",
  "बीस", "इक्कीस", "बाईस", "तेईस", "चौबीस", "पच्चीस", "छब्बीस", "सत्ताईस", "अट्ठाईस", "उनतीस",
  "तीस", "इकतीस", "बत्तीस", "तैंतीस", "चौंतीस", "पैंतीस", "छत्तीस", "सैंतीस", "अड़तीस", "उनतालीस",
  "चालीस", "इकतालीस", "बयालीस", "तैंतालीस", "चवालीस", "पैंतालीस", "छियालीस", "सैंतालीस", "अड़तालीस", "उनचास",
  "पचास", "इक्यावन", "बावन", "तिरपन", "चौवन", "पचपन", "छप्पन", "सत्तावन", "अट्ठावन", "उनसठ",
  "साठ", "इकसठ", "बासठ", "तिरसठ", "चौंसठ", "पैंसठ", "छियासठ", "सड़सठ", "अड़सठ", "उनहत्तर",
  "सत्तर", "इकहत्तर", "बहत्तर", "तिहत्तर", "चौहत्तर", "पचहत्तर", "छिहत्तर", "सतहत्तर", "अठहत्तर", "उन्नासी",
  "अस्सी", "इक्यासी", "बयासी", "तिरासी", "चौरासी", "पचासी", "छियासी", "सतासी", "अट्ठासी", "नवासी",
  "नब्बे", "इक्यानवे", "बानवे", "तिरानवे", "चौरानवे", "पंचानवे", "छियानवे", "सत्तानवे", "अट्ठानवे", "निन्यानवे",
];

const MONTHS = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  hi: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
};

function join(parts) { return parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim(); }

export function englishNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  if (!Number.isInteger(number)) {
    const [whole, fraction] = String(value).split(".");
    return `${englishNumber(whole)} point ${fraction.split("").map((digit) => ENGLISH_ONES[Number(digit)]).join(" ")}`;
  }
  const n = Math.abs(number);
  if (n < 20) return `${number < 0 ? "minus " : ""}${ENGLISH_ONES[n]}`;
  if (n < 100) return join([number < 0 ? "minus" : "", ENGLISH_TENS[Math.floor(n / 10)], n % 10 ? ENGLISH_ONES[n % 10] : ""]);
  if (n < 1_000) return join([number < 0 ? "minus" : "", ENGLISH_ONES[Math.floor(n / 100)], "hundred", n % 100 ? englishNumber(n % 100) : ""]);
  if (n < 100_000) return join([number < 0 ? "minus" : "", englishNumber(Math.floor(n / 1_000)), "thousand", n % 1_000 ? englishNumber(n % 1_000) : ""]);
  if (n < 10_000_000) return join([number < 0 ? "minus" : "", englishNumber(Math.floor(n / 100_000)), "lakh", n % 100_000 ? englishNumber(n % 100_000) : ""]);
  return join([number < 0 ? "minus" : "", englishNumber(Math.floor(n / 10_000_000)), "crore", n % 10_000_000 ? englishNumber(n % 10_000_000) : ""]);
}

export function hindiNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  if (!Number.isInteger(number)) {
    const [whole, fraction] = String(value).split(".");
    return `${hindiNumber(whole)} दशमलव ${fraction.split("").map((digit) => HINDI_SMALL[Number(digit)]).join(" ")}`;
  }
  const n = Math.abs(number);
  const prefix = number < 0 ? "ऋण" : "";
  if (n < 100) return join([prefix, HINDI_SMALL[n]]);
  if (n < 1_000) return join([prefix, HINDI_SMALL[Math.floor(n / 100)], "सौ", n % 100 ? hindiNumber(n % 100) : ""]);
  if (n < 100_000) return join([prefix, hindiNumber(Math.floor(n / 1_000)), "हज़ार", n % 1_000 ? hindiNumber(n % 1_000) : ""]);
  if (n < 10_000_000) return join([prefix, hindiNumber(Math.floor(n / 100_000)), "लाख", n % 100_000 ? hindiNumber(n % 100_000) : ""]);
  return join([prefix, hindiNumber(Math.floor(n / 10_000_000)), "करोड़", n % 10_000_000 ? hindiNumber(n % 10_000_000) : ""]);
}

export function speechReady(text, language) {
  const hindi = language !== "en";
  const numberWords = hindi ? hindiNumber : englishNumber;
  const months = hindi ? MONTHS.hi : MONTHS.en;
  return String(text)
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (_, year, month, day) => `${numberWords(Number(day))} ${months[Number(month) - 1]} ${numberWords(Number(year))}`)
    .replace(/₹\s*(\d+(?:\.\d+)?)/g, (_, amount) => hindi ? `${numberWords(amount)} रुपये` : `${numberWords(amount)} rupees`)
    .replace(/\b\d+(?:\.\d+)?\b/g, (number) => numberWords(number))
    .replace(/एमएसपी/g, "एम एस पी")
    .replace(/\bMSP\b/g, "M S P")
    .replace(/PM-KISAN/gi, hindi ? "पी एम किसान" : "P M Kisan")
    .replace(/[•*_#]/g, " ")
    .replace(/[—–]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

export function chooseBestVoice(voices, language) {
  const target = language === "en" ? "en-IN" : "hi-IN";
  const preferredNames = language === "en"
    ? ["neural", "natural", "google", "microsoft neerja", "microsoft heera", "india"]
    : ["neural", "natural", "google हिन्दी", "google hindi", "microsoft swara", "microsoft madhur", "microsoft kalpana", "hindi"];
  const scored = (voices || []).map((voice) => {
    const lang = String(voice.lang || "").toLowerCase();
    const name = String(voice.name || "").toLowerCase();
    let score = lang === target.toLowerCase() ? 100 : lang.startsWith(target.slice(0, 2).toLowerCase()) ? 60 : 0;
    preferredNames.forEach((preferred, index) => { if (name.includes(preferred.toLowerCase())) score += 30 - index; });
    if (voice.default) score += 2;
    return { voice, score };
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score);
  return scored[0]?.voice || null;
}
