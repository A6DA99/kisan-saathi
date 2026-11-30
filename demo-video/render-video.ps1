param(
  [string]$Root = "D:\kisan-saathi\demo-video"
)

$ErrorActionPreference = "Stop"
$ffmpeg = Get-ChildItem -LiteralPath (Join-Path $Root "work\ffmpeg") -Filter ffmpeg.exe -Recurse | Select-Object -First 1 -ExpandProperty FullName
$ffprobe = Get-ChildItem -LiteralPath (Join-Path $Root "work\ffmpeg") -Filter ffprobe.exe -Recurse | Select-Object -First 1 -ExpandProperty FullName
if (-not $ffmpeg) { throw "Portable FFmpeg was not found under demo-video\work\ffmpeg" }

$scenes = @(
  @{ Image = "01-intro.png"; Audio = "01-opening.mp3" },
  @{ Image = "02-home.png"; Audio = "02-home.mp3" },
  @{ Image = "03-profile.png"; Audio = "03-profile.mp3" },
  @{ Image = "04-schemes.png"; Audio = "04-schemes.mp3" },
  @{ Image = "05-crop.png"; Audio = "05-crop.mp3" },
  @{ Image = "06-mandi.png"; Audio = "06-mandi.mp3" },
  @{ Image = "07-alert.png"; Audio = "07-alert.mp3" },
  @{ Image = "08-help.png"; Audio = "08-help.mp3" },
  @{ Image = "09-admin.png"; Audio = "09-admin.mp3" },
  @{ Image = "10-outro.png"; Audio = "10-closing.mp3" }
)

$work = Join-Path $Root "work\segments"
New-Item -ItemType Directory -Force -Path $work | Out-Null
$segmentPaths = @()

for ($index = 0; $index -lt $scenes.Count; $index += 1) {
  $number = ($index + 1).ToString("00")
  $image = Join-Path (Join-Path $Root "captures") $scenes[$index].Image
  $audio = Join-Path (Join-Path $Root "audio-neural") $scenes[$index].Audio
  $segment = Join-Path $work "$number.mp4"
  & $ffmpeg -y -loop 1 -framerate 30 -i $image -i $audio -filter_complex "[0:v]scale=1440:900,zoompan=z='min(zoom+0.00012,1.025)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1440x900:fps=30,fade=t=in:st=0:d=0.35[v];[1:a]loudnorm=I=-16:TP=-1.5:LRA=7,apad=pad_dur=0.8,afade=t=in:st=0:d=0.18[a]" -map "[v]" -map "[a]" -c:v libopenh264 -b:v 5M -maxrate 7M -bufsize 10M -pix_fmt yuv420p -c:a aac -b:a 96k -shortest -movflags +faststart $segment
  if ($LASTEXITCODE -ne 0) { throw "FFmpeg failed while rendering scene $number" }
  $segmentPaths += $segment
}

$concat = Join-Path $work "concat.txt"
$concatLines = $segmentPaths | ForEach-Object { "file '$($_ -replace "'", "''")'" }
[System.IO.File]::WriteAllLines($concat, $concatLines, (New-Object System.Text.UTF8Encoding($false)))

$output = Join-Path $Root "kisan-saathi-hackathon-demo.mp4"
& $ffmpeg -y -fflags +genpts -f concat -safe 0 -i $concat -c:v copy -af "aresample=async=1:first_pts=0" -c:a aac -b:a 128k -ar 48000 -movflags +faststart $output
if ($LASTEXITCODE -ne 0) { throw "FFmpeg failed while concatenating the final video" }

& $ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,sample_rate,channels -of json $output
Write-Output "Rendered $output"
