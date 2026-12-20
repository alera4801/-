$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
foreach($dir in 'out\classes','out\dex'){New-Item -ItemType Directory -Force "push\$dir"|Out-Null}
Copy-Item online\res,online\assets -Destination push -Recurse -Force
node prepare-push.cjs
if($LASTEXITCODE){throw 'prepare'}
& .\push\build.ps1
