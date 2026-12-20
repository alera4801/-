if($PSVersionTable.PSVersion -lt [version]"7.4"){throw "Requires PowerShell 7.4+"}
. "$PSScriptRoot\Checks.ps1"
$b="$PSScriptRoot\..\Backups\0.12-$(Get-Date -Format yyyyMMdd-HHmmss)"
$b
$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
icacls ..\Backups /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F'
if($LASTEXITCODE){throw 'ACL'}
New-Item -ItemType Directory "$b\original" | Out-Null
$b=(Resolve-Path $b).Path
foreach($f in $files){Copy-Item -LiteralPath $f -Destination "$b\original" -Recurse -Force}
foreach($f in Get-ChildItem "$b\original" -Force -Recurse -File){
 if((Get-FileHash $f.FullName).Hash -ne (Get-FileHash ($f.FullName.Substring("$b\original\".Length))).Hash){throw 'Copy'}
}
$n=Get-Counts volna-db-1
$n
$n | Set-Content "$b\counts.txt"
Invoke-CheckedDocker inspect volna-app-1 volna-db-1 volna-proxy-1 --format '{{.Name}} {{.Id}} {{json .Mounts}} {{.Image}}' | Set-Content "$b\containers.txt"
Invoke-CheckedDocker exec volna-db-1 pg_isready -U volna -d volna
docker exec volna-db-1 pg_dump -U volna -d volna -Fc > "$b\volna.dump"
if($LASTEXITCODE){throw 'dump'}
docker exec volna-proxy-1 tar czf - -C /data . > "$b\tls.tar.gz"
if($LASTEXITCODE){throw 'tls'}
tar -tzf "$b\tls.tar.gz" | Select-String '\.crt$'
if($LASTEXITCODE){throw 'tar'}
$t='volna-check-'+(Get-Random)
Invoke-CheckedDocker run --rm -d --name $t --network none --tmpfs /var/lib/postgresql/data -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_USER=volna postgres:17-alpine
try{
 for($i=0;$i -lt 30;$i++){Start-Sleep 1;docker exec $t pg_isready -h 127.0.0.1 -U volna -d volna; if(!$LASTEXITCODE){break}}
 Invoke-CheckedDocker cp "$b\volna.dump" "${t}:/tmp/v.dump"
 Invoke-CheckedDocker exec $t pg_restore -l /tmp/v.dump | Out-Null
 Invoke-CheckedDocker exec $t pg_restore -e -U volna -d volna /tmp/v.dump
 if((Get-Counts $t) -ne $n){throw 'Counts'}
 'Restore OK'
}finally{Invoke-CheckedDocker stop $t}
@(Get-ChildItem $b -File -Recurse -Force) | Get-FileHash | Export-Csv "$b\hashes.csv"
Test-Web



