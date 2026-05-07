param(
  [string]$HostAddress = "0.0.0.0",
  [int]$Port = 8000,
  [switch]$SkipBuild
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$pythonExe = Join-Path $projectRoot ".venv\Scripts\python.exe"

if (-not (Test-Path $pythonExe)) {
  throw "Python virtual environment not found: $pythonExe"
}

Push-Location $projectRoot
try {
  if (-not $SkipBuild) {
    Write-Host "[intranet] building frontend..."
    npm run build
  }

  $env:DASHBOARD_ALLOW_LOCAL_ADMIN = "true"
  $env:DASHBOARD_ALLOW_PRIVATE_NETWORK_ADMIN = "true"

  $ipv4Addresses = @(
    Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
      Where-Object {
        $_.IPAddress -ne "127.0.0.1" -and
        $_.IPAddress -notlike "169.254*" -and
        $_.PrefixOrigin -ne "WellKnown"
      } |
      Select-Object -ExpandProperty IPAddress -Unique
  )

  Write-Host ""
  Write-Host "[intranet] dashboard server starting..."
  Write-Host "[intranet] local  : http://127.0.0.1:$Port"
  foreach ($ip in $ipv4Addresses) {
    Write-Host "[intranet] shared : http://${ip}:$Port"
  }
  Write-Host "[intranet] if other devices cannot open the page, allow TCP $Port in Windows Firewall."
  Write-Host ""

  & $pythonExe -m uvicorn backend.main:app --host $HostAddress --port $Port
}
finally {
  Pop-Location
}
