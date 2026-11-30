param(
  [string]$OutputDirectory = "D:\kisan-saathi\demo-video\audio"
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null

$scenes = @(
  @{ File = "01-opening.wav"; Text = "Farmers should not have to search across complicated portals for one useful answer. Key-saan Saa-thee turns schemes, crop guidance, mandi prices, alerts, and human support into one clear conversation." },
  @{ File = "02-home.wav"; Text = "This is the voice-first home screen. A farmer can speak in Hindi, Bhojpuri, English, or everyday Hinglish. The three large shortcuts also make the most common journeys available with one tap." },
  @{ File = "03-profile.wav"; Text = "Advice is personalized using district, crop, and land size. The profile is saved only after explicit consent. And the farmer can delete the complete session, including messages, alerts, and help tickets." },
  @{ File = "04-schemes.wav"; Text = "For scheme discovery, Key-saan Saa-thee evaluates the saved profile against transparent eligibility rules. It returns likely matches, explains what to verify, and shows government source links with the answer." },
  @{ File = "05-crop.wav"; Text = "Crop advice combines the farmer's crop and soil context with agronomy rules and demo weather data. Here, expected rain triggers a clear warning not to spray, followed by the relevant field action and source chips." },
  @{ File = "06-mandi.wav"; Text = "For mandi bhaav, the assistant returns the wheat modal price per quintal, compares it with the minimum support price, names the market, labels the data date, and avoids making a risky sell-now decision for the farmer." },
  @{ File = "07-alert.wav"; Text = "The farmer can save a price alert from the same conversation. It is stored in the session and surfaced as an in-app notification, so the journey remains useful even after the immediate question is answered." },
  @{ File = "08-help.wav"; Text = "When automation is not enough, the farmer asks to speak with a person. Key-saan Saa-thee creates a support ticket, provides the Kisan Call Centre number, and keeps the conversation context attached to the session." },
  @{ File = "09-admin.wav"; Text = "The help desk sees the new ticket in a simple queue, with the farmer's district, crop, time, and status. This closes the loop between self-service guidance and assisted support." },
  @{ File = "10-closing.wav"; Text = "Key-saan Saa-thee runs with Docker Compose, persists chat sessions in S Q L lite, and is covered by forty-eight automated tests. It is a complete, source-aware demo journey built for real farmer access, not just a chatbot screen." }
)

$voice = New-Object -ComObject SAPI.SpVoice
$selected = $voice.GetVoices() | Where-Object { $_.GetDescription() -match "Zira" } | Select-Object -First 1
if ($selected) { $voice.Voice = $selected }
$voice.Rate = -1
$voice.Volume = 100

$format = New-Object -ComObject SAPI.SpAudioFormat
$format.Type = 22 # 22.05 kHz, 16-bit, mono PCM

foreach ($scene in $scenes) {
  $target = Join-Path $OutputDirectory $scene.File
  $stream = New-Object -ComObject SAPI.SpFileStream
  $stream.Format = $format
  $stream.Open($target, 3, $false)
  $voice.AudioOutputStream = $stream
  [void]$voice.Speak($scene.Text, 0)
  $stream.Close()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($stream) | Out-Null
}

[System.Runtime.InteropServices.Marshal]::ReleaseComObject($format) | Out-Null
[System.Runtime.InteropServices.Marshal]::ReleaseComObject($voice) | Out-Null
Write-Output "Generated $($scenes.Count) narrated scenes in $OutputDirectory"
