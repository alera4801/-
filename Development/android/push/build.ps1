$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$env:JAVA_HOME=(Resolve-Path '..\tools\jdk-17*').Path
$bt=(Resolve-Path ..\tools\android-15).Path
$jar=(Resolve-Path ..\tools\android-35\android.jar).Path
function Invoke-BuildTool($exe){ & $exe @args; if($LASTEXITCODE){throw $exe} }
Invoke-BuildTool node --check assets\rooms.js
Invoke-BuildTool "$bt\aapt2.exe" compile --dir res -o out\res.zip
Invoke-BuildTool "$bt\aapt2.exe" link -I $jar --manifest AndroidManifest.xml -A assets -o out\base.apk out\res.zip
Invoke-BuildTool "$env:JAVA_HOME\bin\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$jar;$bt\core-lambda-stubs.jar" -classpath "..\tools\okhttp-3.14.9.jar;..\tools\okio-1.17.2.jar" -d out\classes Main.java NotifyService.java
$classes=@(Get-ChildItem out\classes -Recurse -Filter *.class | ForEach-Object FullName)
Invoke-BuildTool "$env:JAVA_HOME\bin\java.exe" -cp "$bt\lib\d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $jar --output out\dex @classes ..\tools\okhttp-3.14.9.jar ..\tools\okio-1.17.2.jar
Invoke-BuildTool "$env:JAVA_HOME\bin\jar.exe" uf out\base.apk -C out\dex classes.dex
Invoke-BuildTool "$bt\zipalign.exe" -f -p 4 out\base.apk out\aligned.apk
$sign=(Resolve-Path ..\..\..\Backups).Path+'\Spiral-signing'
if(!(Test-Path $sign)){
 New-Item -ItemType Directory $sign | Out-Null
 $secret=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
 ConvertFrom-SecureString (ConvertTo-SecureString $secret -AsPlainText -Force) | Set-Content "$sign\password.dpapi"
}
$env:VOLNA_KEY=ConvertTo-SecureString (Get-Content "$sign\password.dpapi") | ConvertFrom-SecureString -AsPlainText
try{
 if(!(Test-Path "$sign\spiral.p12")){
 Invoke-BuildTool "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -alias spiral -keyalg RSA -keysize 3072 -validity 10000 -dname CN=VolnaSpiral -keystore "$sign\spiral.p12" '-storepass:env' VOLNA_KEY
 }
 $apk='..\..\..\APK\Volna-Spiral-0.13-push.apk'
 Invoke-BuildTool "$env:JAVA_HOME\bin\java.exe" -jar "$bt\lib\apksigner.jar" sign --ks "$sign\spiral.p12" --ks-pass env:VOLNA_KEY --v4-signing-enabled false --out $apk out\aligned.apk
 Invoke-BuildTool "$env:JAVA_HOME\bin\java.exe" -jar "$bt\lib\apksigner.jar" verify --verbose $apk
 Invoke-BuildTool "$bt\zipalign.exe" -c 4 $apk
 & "$bt\aapt.exe" dump badging $apk | Select-Object -First 10
}finally{$env:VOLNA_KEY=$null}





