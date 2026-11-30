import test from "node:test";
import assert from "node:assert/strict";
import { chooseBestVoice, englishNumber, hindiNumber, speechReady } from "../../frontend/src/speech.js";

test("speaks mandi prices as natural Hindi numbers", () => {
  assert.equal(hindiNumber(2425), "दो हज़ार चार सौ पच्चीस");
  assert.match(speechReady("भाव 2425 रुपये है", "hi"), /दो हज़ार चार सौ पच्चीस रुपये/);
});

test("speaks decimals and dates naturally", () => {
  assert.equal(hindiNumber(2.5), "दो दशमलव पाँच");
  assert.equal(englishNumber(2610), "two thousand six hundred ten");
  assert.match(speechReady("Data date 2026-11-30", "en"), /thirty November two thousand twenty six/);
});

test("selects a matching natural language voice", () => {
  const voices = [
    { name: "Microsoft David", lang: "en-US", default: true },
    { name: "Generic Hindi", lang: "hi-IN", default: false },
    { name: "Microsoft Swara Online Natural", lang: "hi-IN", default: false },
  ];
  assert.equal(chooseBestVoice(voices, "hi").name, "Microsoft Swara Online Natural");
});
