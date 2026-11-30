# Kisan Saathi hackathon demo video

Final video: `kisan-saathi-hackathon-demo.mp4`

- Runtime: 2 minutes 47.8 seconds
- Video: H.264, 1440 × 900, 30 fps
- Audio: AAC mono, 48 kHz, normalized to approximately -17 dB mean
- Voice: Microsoft `en-IN-NeerjaNeural`, paced 5% slower for a natural Indian-English delivery
- Content: real screenshots captured from the Docker-hosted app at `http://localhost:8787`

The video covers the voice-first home, consented profile, scheme eligibility, crop and weather guidance, mandi price plus MSP comparison, persistent price alerts, human escalation, the help-desk queue, Docker readiness, SQLite persistence, and the automated test count.

## Files

- `narration-script.txt` — judge-facing narration transcript
- `capture-demo.mjs` — reproducible browser capture script
- `make-neural-narration.mjs` — neural narration generator
- `make-narration.ps1` — offline Windows voice fallback
- `render-video.ps1` — MP4 renderer and media probe

Open the finished video in PowerShell:

```powershell
Start-Process 'D:\kisan-saathi\demo-video\kisan-saathi-hackathon-demo.mp4'
```
