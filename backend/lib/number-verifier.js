function extractNumbers(value) {
  return String(value ?? "").match(/\d+(?:\.\d+)?/g) || [];
}

function collectNumbers(value, output = new Set(), seen = new Set()) {
  if (value === null || value === undefined) return output;
  if (typeof value === "object") {
    if (seen.has(value)) return output;
    seen.add(value);
    for (const item of Array.isArray(value) ? value : Object.values(value)) collectNumbers(item, output, seen);
    return output;
  }
  for (const number of extractNumbers(value)) output.add(number);
  return output;
}

export function verifyReplyNumbers(reply, toolOutput, profile = {}) {
  const replyNumbers = extractNumbers(reply);
  const allowed = collectNumbers({ toolOutput, profile });
  const unverified = [...new Set(replyNumbers.filter((number) => !allowed.has(number)))];
  return { verified: unverified.length === 0, reply_numbers: [...new Set(replyNumbers)], unverified };
}

export function guardReplyNumbers(reply, toolOutput, profile, language) {
  const verification = verifyReplyNumbers(reply, toolOutput, profile);
  if (verification.verified) return { reply, verification };
  return {
    reply: language === "en"
      ? "I could not verify a number in that answer. Please open the official source before acting on it."
      : language === "bho"
        ? "एह जवाब के एगो संख्या जाँच ना हो पावल। काम करे से पहिले सरकारी स्रोत खोलीं।"
        : "इस उत्तर की एक संख्या सत्यापित नहीं हो सकी। कोई कदम उठाने से पहले आधिकारिक स्रोत खोलें।",
    verification,
  };
}
