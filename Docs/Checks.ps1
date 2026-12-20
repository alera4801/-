$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot\..\Server"
$files=@('private','public','qr','.dockerignore','.env','.gitignore','Caddyfile','Caddyfile.bak','compose.yaml','Dockerfile','README.md','README.txt','server.mjs','Start-LAN.cmd','Start-LAN.ps1','Start-PC.cmd','test.mjs','Update-Volna.cmd')
function Invoke-CheckedDocker {
 & docker @args
 if($LASTEXITCODE){throw "Docker failed: $($args[0])"}
}
function Get-Counts($container){
 $sql="select (select count(*) from accounts)+(select count(*) from members),(select count(distinct (least(author,dest),greatest(author,dest))) from posts where dest not in (select id from rooms)),(select count(*) from rooms where category=1),(select count(*) from rooms where category=2),count(*),count(*) filter(where gone=0) from posts"
 Invoke-CheckedDocker exec $container psql -U volna -d volna -Atc $sql
}
function Test-Web {
 foreach($page in '','rooms.html'){
 curl.exe --noproxy '*' --ssl-no-revoke --cacert private/Volna-CA.crt -fsS --max-time 8 -o NUL -w "%{http_code} " "https://192.168.1.56:8443/$page"
 if($LASTEXITCODE){throw 'HTTPS'}
 }
}

