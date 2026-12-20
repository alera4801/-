$ErrorActionPreference='Stop'
$adb=Join-Path $PSScriptRoot '../android/tools/cap-sdk/platform-tools/adb.exe'
if(!(Test-Path -LiteralPath $adb)) { $adb=(Get-Command adb.exe).Source }
$response=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8787/' -TimeoutSec 5
if($response.StatusCode -ne 200){throw 'Preview unavailable'}
& $adb reverse tcp:8787 tcp:8787
if($LASTEXITCODE -ne 0){throw 'Connect one authorized Android device via USB'}
& $adb shell am start -n ru.volna.preview/.MainActivity
if($LASTEXITCODE -ne 0){throw 'Install the network preview APK first'}
