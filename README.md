# Угадай футболиста — CLUB GUESS

Мобильная футбольная викторина: в каждом раунде показываются три клуба, а игрок должен назвать **одного** футболиста, который выступал хотя бы за один из них.

## Главное правило — одна попытка на раунд
- 1 совпавший клуб — 1 очко.
- 2 совпавших клуба — 2 очка.
- Все 3 клуба — 3 очка.
- Неверный выбранный футболист завершает раунд без очков.
- Если время закончилось, раунд завершается без ответа.
- Повторная попытка в том же раунде невозможна.

Пример: если на экране Manchester United, Real Madrid и Juventus, а выбран Cristiano Ronaldo, игрок получает 3 очка.

## Режимы
- **Против ИИ:** индивидуальный матч против трёх виртуальных соперников.
- **Тренировка:** матч без соперников.
- **Командный 4×4:** пользователь и три виртуальных партнёра против четырёх виртуальных соперников.
- **Варианты ответа:** один ответ выбирается из четырёх карточек.

Все режимы используют одно и то же правило одной попытки за раунд. Виртуальные соперники — локальная симуляция, не реальные онлайн-игроки.

## Настройки
- 5, 10 или 15 раундов.
- Лёгкая сложность — 25 секунд.
- Средняя сложность — 15 секунд.
- Сложная сложность — 10 секунд.
- Светлая и тёмная темы.
- Русский и латинский ввод имени, подсказки игроков.
- Личный профиль, история матчей и локальная статистика.

## Данные
- Снимок зарегистрированных составов сезона 2026/27 для восьми лиг: Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Saudi Pro League, Eredivisie и Primeira Liga.
- 4,772 записи текущих составов и 150 клубных эмблем.
- После объединения с отобранными историческими карьерами — около 4,878 игровых записей.
- Источники и даты обновления сохранены в `teams.js`.
- Полная историческая карьера каждого игрока пока не гарантируется. Если в базе подтверждён только текущий клуб, игрок может совпасть только с ним.

## Android / RuStore
Проект использует Capacitor 8. GitHub Actions собирает:
- тестовый APK для установки на Android;
- release AAB-кандидат для последующей подписи и загрузки в RuStore;
- локальный комплект web-assets для офлайн-режима.

Package ID: `ru.clubguess.game` (перед первой публикацией необходимо убедиться в RuStore Console, что он свободен).

Android: minimum API 26 (Android 8), target/compile API 37. Приложение портретное, игровые данные и клубные эмблемы включаются в пакет.

**Важно:** debug APK подходит для личного тестирования, но не для публикации. Release AAB, собранный GitHub Actions, не подписан ключом разработчика. Перед отправкой в RuStore нужно настроить и сохранить собственный ключ подписи; не теряй его.

## Конфиденциальность и сеть
Версия 1.1.0 не содержит рекламы, аналитики, встроенных покупок, аккаунтов или облачной синхронизации. Никнейм, история игр, результаты и тема сохраняются локально на устройстве. В APK логотипы клубов упаковываются внутрь приложения и доступны офлайн. Политика: [privacy-policy.html](./privacy-policy.html).

## Сборка
- `npm install`
- `npm test`
- `npm run build:web`
- `npx cap add android`
- `npm run prepare:android`
- `npx cap sync android`
- `cd android && ./gradlew assembleDebug bundleRelease`

GitHub Actions выполняет эти шаги автоматически по push в `main` и вручную через workflow dispatch.

## Ограничения первой версии
Реальные онлайн-комнаты, синхронизация игровых раундов между людьми, глобальные рейтинги, турниры, реклама и платежи не входят в версию 1.1.0. Не заявляйте эти функции в карточке RuStore до их реализации и отдельного тестирования.

## Android release signing
For a store-ready APK, add the four private GitHub Actions secrets documented in [store/APK_SIGNING_SETUP_RU.md](./store/APK_SIGNING_SETUP_RU.md). The build workflow will then generate a signed Release APK in addition to the test APK and unsigned AAB candidate. Keep the keystore and its passwords backed up; do not commit them to the repository.

## RuStore publication pack
- [Russian store listing text](./store/STORE_LISTING_RU.md)
- [RuStore publication checklist](./store/RUSTORE_CHECKLIST_RU.md)
- [Android APK signing instructions](./store/APK_SIGNING_SETUP_RU.md)
- [Privacy policy](./privacy-policy.html)

The Android build workflow produces a debug APK for device testing, unsigned release candidates, a web preview ZIP, a 512×512 icon and eight portrait store screenshots. A signed release APK is produced only after the owner creates a permanent keystore and configures the four private GitHub Actions secrets. The successful build run from 22 December 2026 is linked in the repository Actions tab.
