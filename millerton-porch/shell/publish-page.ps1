# Sends a new porch page to the frame, wherever it is.
#
#   .\publish-page.ps1                      build the page from this repo and publish it
#   .\publish-page.ps1 -Errand reload       also ask the frame to do one thing: reload, restart or back
#   .\publish-page.ps1 -Errand back -ErrandOnly    send only the errand, keep the page that is published
#   .\publish-page.ps1 -Status              show the frame's last check-in and stop
#   .\publish-page.ps1 -Broken              TEST: publish a page that never comes up, to prove the frame goes back
#
# How it reaches her: the page is zipped and put in the family's private storage with a
# small note beside it (current.json: the version name and the zip's fingerprint). The
# frame asks the server every ten minutes, fetches the zip, checks the fingerprint, shows
# the new page on trial, and keeps it only if it comes up. Otherwise it goes back by itself.
#
# Needs the Supabase command-line tool, signed in and linked to the homestead project
# (supabase link), run from anywhere inside this repo.
param(
  [string]$Version = (Get-Date -Format 'yyyy.MM.dd-HHmm'),
  [ValidateSet('', 'reload', 'restart', 'back')][string]$Errand = '',
  [switch]$ErrandOnly,
  [switch]$Status,
  [switch]$Broken
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$repo = Resolve-Path "$here\..\.."
$out = "$here\out"
if ($Version -notmatch '^[A-Za-z0-9._-]{1,40}$') { throw 'A version name is letters, digits, dots, dashes and underscores, 40 at most.' }

# The storage tool reads local files relative to the repo and cannot take a drive letter,
# so everything is done from the repo's top folder with forward-slash paths ($loc).
function Storage { param([string[]]$a) cmd /c ("supabase storage " + ($a -join ' ') + " --linked --experimental --workdir `"$repo`" 2>nul") }
New-Item -ItemType Directory -Force $out | Out-Null
$loc = 'millerton-porch/shell/out'
Push-Location $repo
try {
  $hh = @(Storage @('ls', 'ss:///porch/') | Where-Object { $_ -match '^[0-9a-f-]{36}/?$' })
  if ($hh.Count -ne 1) { throw "Expected one family folder in storage, found $($hh.Count)." }
  $base = "ss:///porch/$($hh[0].TrimEnd('/'))/frame"

  if ($Status) {
    Remove-Item "$out\status.json" -ErrorAction SilentlyContinue -Confirm:$false
    Storage @('cp', "$base/status.json", "$loc/status.json") | Out-Null
    if (Test-Path "$out\status.json") { Get-Content "$out\status.json" -Raw } else { 'The frame has not checked in yet.' }
    return
  }

  $note = @{}
  if ($ErrandOnly) {
    if (-not $Errand) { throw '-ErrandOnly needs -Errand.' }
    Remove-Item "$out\current.json" -ErrorAction SilentlyContinue -Confirm:$false
    Storage @('cp', "$base/current.json", "$loc/current.json") | Out-Null
    if (Test-Path "$out\current.json") { $old = Get-Content "$out\current.json" -Raw | ConvertFrom-Json; $note.version = $old.version; $note.sha256 = $old.sha256 }
  } else {
    # 1. the page, exactly as the app build stages it
    powershell -NoProfile -ExecutionPolicy Bypass -File "$here\build.ps1" | Out-Null
    $www = "$out\assets\www"
    if (-not (Test-Path "$www\index.html")) { throw 'The build did not leave a page in out\assets\www.' }
    if ($Broken) { [IO.File]::WriteAllText("$www\index.html", '<!doctype html><title>broken on purpose</title><body style="background:#300;color:#fff;font:40px sans-serif">A page that never comes up (test)</body>') }

    # 2. zip it, with forward-slash names
    Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
    $zip = "$out\page-$Version.zip"
    Remove-Item $zip -ErrorAction SilentlyContinue -Confirm:$false
    $z = [IO.Compression.ZipFile]::Open($zip, 'Create')
    try {
      Get-ChildItem $www -Recurse -File | ForEach-Object {
        $name = $_.FullName.Substring($www.Length + 1).Replace('\', '/')
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z, $_.FullName, $name, 'Optimal') | Out-Null
      }
    } finally { $z.Dispose() }
    $note.version = $Version
    $note.sha256 = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()

    # 3. the zip goes up first, the note after it, so the frame never reads of a page that is not there
    Storage @('rm', "$base/page-$Version.zip", '--yes') | Out-Null
    Storage @('cp', "$loc/page-$Version.zip", "$base/page-$Version.zip") | Out-Null
    if (-not (Storage @('ls', "$base/") | Where-Object { $_ -eq "page-$Version.zip" })) { throw 'The page did not reach storage.' }
    "page $Version uploaded ({0:N1} MB)" -f ((Get-Item $zip).Length / 1MB)
  }
  if ($Errand) { $note.command = @{ id = (Get-Date -Format 'yyyyMMdd-HHmmss'); do = $Errand } }

  [IO.File]::WriteAllText("$out\current.json", ($note | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding $false))
  Storage @('rm', "$base/current.json", '--yes') | Out-Null
  Storage @('cp', "$loc/current.json", "$base/current.json") | Out-Null
  "published: " + (Get-Content "$out\current.json" -Raw)
  'The frame picks this up at its next check-in (every ten minutes).'
} finally { Pop-Location }
