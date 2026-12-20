param([Parameter(Mandatory)][ValidatePattern('^volna(-[0-9]+)?\.[a-z0-9-]+\.ts\.net$')][string]$PublicHost)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$dest=Join-Path $PSScriptRoot 'online'
foreach($dir in 'out\classes','out\dex','res\xml'){New-Item -ItemType Directory -Force (Join-Path $dest $dir) | Out-Null}
node prepare.cjs
if($LASTEXITCODE){throw 'Assets'}
Copy-Item res,assets -Destination $dest -Recurse -Force
(Get-Content Main.java -Raw).Replace('192.168.1.56:8443',$PublicHost) | Set-Content "$dest\Main.java"
(Get-Content AndroidManifest.xml -Raw).Replace('versionCode="14"','versionCode="16"').Replace('0.13-preview2','0.13-online2') | Set-Content "$dest\AndroidManifest.xml"
'<network-security-config><base-config cleartextTrafficPermitted="false"><trust-anchors><certificates src="system"/></trust-anchors></base-config></network-security-config>' | Set-Content "$dest\res\xml\network_security_config.xml"
$s=Get-Content build.ps1 -Raw
$s=$s.Substring(0,$s.IndexOf('$raw='))+$s.Substring($s.IndexOf('Invoke-BuildTool node --check'))
$s=$s.Replace("Resolve-Path tools\","Resolve-Path ..\tools\").Replace("'tools\","'..\tools\").Replace(' out\raw_volna_ca.der.flat','').Replace('..\..\Backups','..\..\..\Backups').Replace('..\..\APK','..\..\..\APK').Replace('0.13-preview2.apk','0.13-online2.apk')
$s | Set-Content "$dest\build.ps1"
& "$dest\build.ps1"


