param([string]$OutputDirectory = "$PSScriptRoot\..\frontend\public\audio")
$resolved = [System.IO.Path]::GetFullPath($OutputDirectory)
New-Item -ItemType Directory -Path $resolved -Force | Out-Null
function Write-Voice([string]$Path, [string]$Text) {
  $voice = New-Object -ComObject SAPI.SpVoice
  $stream = New-Object -ComObject SAPI.SpFileStream
  $stream.Open($Path, 3, $false)
  $voice.AudioOutputStream = $stream
  [void]$voice.Speak($Text)
  $stream.Close()
}
Write-Voice (Join-Path $resolved "backup-en.wav") "Kisan Saathi is ready. Please read the answer shown on screen."
Write-Voice (Join-Path $resolved "backup-hi.wav") "Kisan Saathi taiyar hai. Kripya screen par dikhaya jawab padhein."
Write-Output "Created backup audio in $resolved"
