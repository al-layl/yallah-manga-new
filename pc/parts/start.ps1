# Starts YallaManga for the phones and tablets on your home Wi-Fi. Closing the window stops it.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
try {
  Add-Type -TypeDefinition ([IO.File]::ReadAllText((Join-Path $here 'Starter.cs'))) -IgnoreWarnings -WarningAction SilentlyContinue
  $port = [YallaStarter]::Start((Join-Path (Split-Path -Parent $here) 'app'), 8787)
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
