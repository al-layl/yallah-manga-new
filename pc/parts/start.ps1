# Starts YallaManga for the phones and tablets on your home Wi-Fi. Closing the window stops it.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
try {
  Add-Type -TypeDefinition ([IO.File]::ReadAllText((Join-Path $here 'Starter.cs'))) -IgnoreWarnings -WarningAction SilentlyContinue
  # From the GitHub download the app sits beside the pc folder; in the packed version it is right here.
  $base = Split-Path -Parent $here
  $app = Join-Path $base 'app'
  if (-not (Test-Path (Join-Path $app 'index.html'))) { $app = Join-Path (Split-Path -Parent $base) 'app' }
  if (-not (Test-Path (Join-Path $app 'index.html'))) { throw 'The app folder is missing. Extract the whole ZIP, then start it from the extracted folder.' }
  # A second copy would get another address, where your sources and library seem to be gone.
  while ($true) {
    $running = [YallaStarter]::Running(8787)
    if (-not $running) { break }
    if ($running -eq 'same') {
      Write-Host ''
      Write-Host '  YallaManga is already running in another window. Opening it.' -ForegroundColor Green
      if (-not $env:YALLA_TEST) { Start-Process 'http://localhost:8787/phone.html'; Start-Sleep -Seconds 4 }
      exit 0
    }
    Write-Host ''
    Write-Host '  An older YallaManga is still running.' -ForegroundColor Yellow
    Write-Host '  Close its black window. Your sources and library stay where they are.'
    if ($env:YALLA_TEST) { exit 2 }
    Read-Host '  Then press Enter here'
  }
  $port = [YallaStarter]::Start($app, 8787)
} catch {
  Write-Host ''
  Write-Host '  YallaManga could not start:' -ForegroundColor Red
  Write-Host "  $($_.Exception.Message)"
  if (-not $env:YALLA_TEST) { Read-Host '  Press Enter to close' }
  exit 1
}
$address = "http://$([YallaStarter]::HomeAddress()):$port"
Write-Host ''
Write-Host '  YallaManga is running.' -ForegroundColor Green
Write-Host ''
Write-Host '  On your phone (same Wi-Fi), open:'
Write-Host "  $address" -ForegroundColor Yellow
Write-Host ''
Write-Host '  Keep this window open while you read. Close it to stop.'
if (-not $env:YALLA_TEST) { Start-Process "http://localhost:$port/phone.html" }
while ($true) { Start-Sleep -Seconds 3600 }
