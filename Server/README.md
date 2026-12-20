# Волна 0.12
Запустите Docker Desktop в режиме Linux. В C:\Volna\Server проверьте наличие .env и существующих томов volna_pgdata и volna_tls. Для обычного запуска используйте docker compose start, для проверки docker compose ps, для остановки docker compose stop.
Адрес в домашней сети https://192.168.1.56:8443. Корневой сертификат находится в private\Volna-CA.crt. Сверяйте отпечаток по доверенному каналу.
Start-LAN.cmd предназначен для настройки LAN, может переписать .env и создать приглашение. Start-PC.cmd запускает отдельную SQLite-версию.
Полная инструкция по запуску и восстановлению в ..\Docs\INSTALLATION.md.
