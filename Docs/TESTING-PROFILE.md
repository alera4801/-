# Проверка 0.13-profile

Два тестовых аккаунта на volna-dev, Chrome 390×844 и 360×720 (плотность 2). Отдельно проверены веб-файлы и скрипты, извлечённые из подписанного APK. Проверки в Development/profile/qa.mjs и qa-apk.mjs запускаются из Development.

- Успешны вход, смена имени, фото, удаление фото, повторный вход по прежнему логину, поиск по @username, просмотр профиля, обновление второго клиента и статусов.
- Повтор ника при смене регистра отклонён с 409, короткий ник и недопустимое фото с 400, сохранение без сеанса с 401.
- Свайп на 32 пикселя возвращает чат на место, на 225 пикселей закрывает. Счётчик администратора сохранён.
- Нативное окно выбора файла и аппаратная плавность на физическом устройстве пока не проверены.

Ориентиры — [Android, размеры элементов](https://developer.android.com/develop/ui/compose/accessibility/api-defaults), [Android, переход назад](https://developer.android.com/design/ui/mobile/guides/patterns/predictive-back), [Signal, редактирование профиля](https://support.signal.org/hc/en-us/articles/360007059952-Edit-my-Profile), [Telegram, username](https://telegram.org/faq#usernames-and-t-me).
