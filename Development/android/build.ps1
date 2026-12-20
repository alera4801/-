$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$env:JAVA_HOME=(Resolve-Path 'tools\jdk-17*').Path
$bt=(Resolve-Path tools\android-15).Path
$jar=(Resolve-Path tools\android-35\android.jar).Path
function Invoke-BuildTool($exe){ & $exe @args; if($LASTEXITCODE){throw $exe} }
$raw='..\..\Versions\0.13\Android\res\raw'
New-Item -ItemType Directory -Force $raw | Out-Null
Invoke-BuildTool node '-e' "const fs=require('fs'),c=new (require('crypto').X509Certificate)(fs.readFileSync('../../Server/private/Volna-CA.crt'));if(!c.ca||c.fingerprint256!=='C0:7F:4E:C3:EB:63:FE:91:AC:6C:FB:9F:CC:62:34:06:93:B2:28:9D:83:05:E1:C2:CF:78:27:AC:FC:66:F4:25')throw Error('CA changed');fs.writeFileSync('../../Versions/0.13/Android/res/raw/volna_ca.der',c.raw)"
Invoke-BuildTool "$bt\aapt2.exe" compile "$raw\volna_ca.der" -o out
Invoke-BuildTool node prepare.cjs
Invoke-BuildTool node --check assets\rooms.js
Invoke-BuildTool "$bt\aapt2.exe" compile --dir res -o out\res.zip
Invoke-BuildTool "$bt\aapt2.exe" link -I $jar --manifest AndroidManifest.xml -A assets -o out\base.apk out\res.zip out\raw_volna_ca.der.flat
Invoke-BuildTool "$env:JAVA_HOME\bin\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$jar;$bt\core-lambda-stubs.jar" -d out\classes Main.java
$classes=@(Get-ChildItem out\classes -Recurse -Filter *.class | ForEach-Object FullName)
Invoke-BuildTool "$env:JAVA_HOME\bin\java.exe" -cp "$bt\lib\d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $jar --output out\dex @classes
Invoke-BuildTool "$env:JAVA_HOME\bin\jar.exe" uf out\base.apk -C out\dex classes.dex
Invoke-BuildTool "$bt\zipalign.exe" -f -p 4 out\base.apk out\aligned.apk
$sign=(Resolve-Path ..\..\Backups).Path+'\Spiral-signing'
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
 $apk='..\..\APK\Volna-Spiral-0.13-preview2.apk'
 Invoke-BuildTool "$env:JAVA_HOME\bin\java.exe" -jar "$bt\lib\apksigner.jar" sign --ks "$sign\spiral.p12" --ks-pass env:VOLNA_KEY --v4-signing-enabled false --out $apk out\aligned.apk
 Invoke-BuildTool "$env:JAVA_HOME\bin\java.exe" -jar "$bt\lib\apksigner.jar" verify --verbose $apk
 Invoke-BuildTool "$bt\zipalign.exe" -c 4 $apk
 & "$bt\aapt.exe" dump badging $apk | Select-Object -First 10
}finally{$env:VOLNA_KEY=$null}




