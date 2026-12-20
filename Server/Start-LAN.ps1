$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Invoke-VolnaDocker {
  & docker @args
  if ($LASTEXITCODE -ne 0) { throw 'Docker failed. Check Docker Desktop and the output above.' }
}
Invoke-VolnaDocker info --format '{{.ServerVersion}}'
$ips = @(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | ForEach-Object { $_.IPv4Address.IPAddress } | Where-Object { $_ -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)' })
if (!$ips.Count) { throw 'No private LAN address found.' }
$ip=$ips[0]
if ($ips.Count -gt 1) {
  $ips | Write-Host
  $ip=Read-Host 'Enter LAN IPv4 from list'
  if ($ips -notcontains $ip) { throw 'Invalid address' }
}
if (Test-Path .env) {
 $secret = Get-Content .env | Where-Object { $_ -match '^DB_PASS=[0-9a-f]{64}$' }
 if (!$secret) { throw 'Check existing .env' }
} else {
 $bytes=New-Object byte[] 32
 $gen=[Security.Cryptography.RandomNumberGenerator]::Create()
 $gen.GetBytes($bytes)
 $secret='DB_PASS='+[BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant()
}
Set-Content -Path .env -Encoding ASCII -Value @($secret,"LAN_IP=$ip")
New-Item -ItemType Directory -Force private | Out-Null
Invoke-VolnaDocker compose up --build -d --wait
Invoke-VolnaDocker compose cp proxy:/data/caddy/pki/authorities/local/root.crt ./private/Volna-CA.crt
Get-FileHash ./private/Volna-CA.crt
Write-Host "Server https://${ip}:8443"
Write-Host 'Install Volna-CA.crt on the test phone only if you trust this private CA.'
Read-Host 'Press Enter to check account and generate a replacement invitation if needed'
if (Test-Path private/invite.html) { Remove-Item private/invite.html }
Invoke-VolnaDocker compose run --rm --no-deps -T -v "${PSScriptRoot}/private:/out" app node server.mjs invite
if (Test-Path private/invite.html) {Start-Process ./private/invite.html}
