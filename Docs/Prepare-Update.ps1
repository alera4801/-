param([Parameter(Mandatory)][ValidatePattern('^\d+\.\d+$')][string]$Version)
$ErrorActionPreference='Stop'
$dir=Join-Path $PSScriptRoot "..\Versions\$Version"
$zip=Join-Path $dir "Volna-Server-$Version.zip"
$dst=Join-Path $dir Adapted
if(Test-Path $dst){throw 'Adapted exists'}
$z=[IO.Compression.ZipFile]::OpenRead($zip)
try{
 $entry=$z.GetEntry('Update-Volna.cmd')
 $reader=[IO.StreamReader]::new($entry.Open())
 $cmd=$reader.ReadToEnd()
 $reader.Dispose()
}finally{$z.Dispose()}
$old='cd /d C:\Volna || goto fail'
if(!$cmd.Contains($old) -or !$cmd.Contains('bak=private\')){throw 'Unexpected installer. Review manually.'}
$cmd=$cmd.Replace($old,'cd /d "%~dp0..\..\..\Server" || goto fail'+"`r`n"+'if not exist "..\Backups\." goto fail').Replace('bak=private\','bak=..\Backups\')
if($cmd -match '(?i)C:\\Volna|[^\x00-\x7f]'){throw 'Review paths or encoding'}
Expand-Archive -LiteralPath $zip -DestinationPath $dst
Set-Content "$dst\Update-Volna.cmd" $cmd -Encoding ascii
