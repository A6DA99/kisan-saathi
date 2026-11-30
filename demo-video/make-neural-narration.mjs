import { mkdir } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { MsEdgeTTS, OUTPUT_FORMAT } = require("D:\\kisan-saathi\\demo-video\\work\\tts\\node_modules\\msedge-tts\\dist\\index.js");

const outputDirectory = "D:\\kisan-saathi\\demo-video\\audio-neural";
await mkdir(outputDirectory, { recursive: true });

const scenes = [
  ["01-opening.mp3", "Farmers should not have to search across complicated portals for one useful answer. Kisan Saathi turns schemes, crop guidance, mandi prices, alerts, and human support into one clear conversation."],
  ["02-home.mp3", "This is the voice-first home screen. A farmer can speak in Hindi, Bhojpuri, English, or everyday Hinglish. The three large shortcuts also make the most common journeys available with one tap."],
  ["03-profile.mp3", "Advice is personalized using district, crop, and land size. The profile is saved only after explicit consent. And the farmer can delete the complete session, including messages, alerts, and help tickets."],
  ["04-schemes.mp3", "For scheme discovery, Kisan Saathi evaluates the saved profile against transparent eligibility rules. It returns likely matches, explains what to verify, and shows government source links with the answer."],
  ["05-crop.mp3", "Crop advice combines the farmer's crop and soil context with agronomy rules and demo weather data. Here, expected rain triggers a clear warning not to spray, followed by the relevant field action and source chips."],
  ["06-mandi.mp3", "For mandi bhav, the assistant returns the wheat modal price per quintal, compares it with the minimum support price, names the market, labels the data date, and avoids making a risky sell-now decision for the farmer."],
  ["07-alert.mp3", "The farmer can save a price alert from the same conversation. It is stored in the session and surfaced as an in-app notification, so the journey remains useful even after the immediate question is answered."],
  ["08-help.mp3", "When automation is not enough, the farmer asks to speak with a person. Kisan Saathi creates a support ticket, provides the Kisan Call Centre number, and keeps the conversation context attached to the session."],
  ["09-admin.mp3", "The help desk sees the new ticket in a simple queue, with the farmer's district, crop, time, and status. This closes the loop between self-service guidance and assisted support."],
  ["10-closing.mp3", "Kisan Saathi runs with Docker Compose, persists chat sessions in SQLite, and is covered by forty-eight automated tests. It is a complete, source-aware demo journey built for real farmer access, not just a chatbot screen."],
];

const tts = new MsEdgeTTS({ connectionTimeoutMs: 15000, synthesisTimeoutMs: 45000 });
try {
  await tts.setMetadata("en-IN-NeerjaNeural", OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  for (const [file, text] of scenes) {
    const { audioStream } = tts.toStream(text, { rate: "-5%", volume: "+0%", pitch: "-2Hz" });
    await pipeline(audioStream, createWriteStream(`${outputDirectory}\\${file}`));
    console.log(`Generated ${file}`);
  }
} finally {
  tts.close();
}
