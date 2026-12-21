# Векторные эмодзи «Волны»

Набор включает собственные рисунки и адаптации [OpenMoji 17.0.0](https://openmoji.org/) от авторов OpenMoji. Изменены контуры, цвета и оформление лиц. Графический набор graphics.json распространяется по [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Копия лицензии находится рядом.

Готовый набор используется при сборке Android. Чтобы заново сгенерировать его, распакуйте пакет openmoji версии 17.0.0 и из Development/capacitor выполните `node build-glass.mjs /путь/к/package`. Внутри package должен находиться каталог color/svg. Для сборки также нужен emojibase-data из зависимостей проекта.
