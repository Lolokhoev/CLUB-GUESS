# Подпись Release APK для RuStore

Этот шаг нужен перед отправкой APK в RuStore. Debug APK можно установить для тестирования, но для публикации нужен Release APK с постоянным ключом разработчика.

## Важно

- Ключ подписи должен принадлежать владельцу приложения.
- Сохрани файл keystore и оба пароля в двух безопасных местах.
- Не загружай keystore в GitHub-файлы, Issues, публичные чаты или коммиты.
- Для всех будущих обновлений APK используй тот же ключ. Потеря ключа может помешать обновлению уже опубликованного приложения.

## 1. Создай ключ на Android

Один из вариантов — Termux с Java (установи Termux из F-Droid, а не с неизвестных сайтов):

\`\`\`bash
pkg update
pkg install openjdk-21 coreutils
\`\`\`

Создай keystore:

\`\`\`bash
keytool -genkeypair -v \\
  -keystore club-guess-upload.jks \\
  -alias club-guess-upload \\
  -keyalg RSA \\
  -keysize 2048 \\
  -validity 36500
\`\`\`

Задай собственный сложный пароль хранилища и отдельный пароль ключа. Запиши:
- имя файла: \`club-guess-upload.jks\`;
- alias: \`club-guess-upload\`;
- пароль хранилища;
- пароль ключа.

Командой ниже создай текстовую копию для GitHub Secret:

\`\`\`bash
base64 -w 0 club-guess-upload.jks > club-guess-upload-base64.txt
\`\`\`

Оставь оригинальный \`.jks\` в отдельной резервной копии. Файл base64 — не резервная копия, он нужен только для GitHub Actions.

## 2. Добавь четыре GitHub Secrets

Открой:

[GitHub → Settings → Secrets and variables → Actions](https://github.com/Lolokhoev/CLUB-GUESS/settings/secrets/actions)

Нажми **New repository secret** и создай:

| Secret name | Что вставить |
|---|---|
| \`RUSTORE_APK_KEYSTORE_BASE64\` | Всё содержимое \`club-guess-upload-base64.txt\` |
| \`RUSTORE_APK_KEYSTORE_PASSWORD\` | Пароль хранилища |
| \`RUSTORE_APK_KEY_ALIAS\` | \`club-guess-upload\` |
| \`RUSTORE_APK_KEY_PASSWORD\` | Пароль ключа |

Эти секреты не попадут в открытые файлы репозитория. Workflow декодирует keystore во временную папку runner, подписывает Release APK и удаляет временный файл после шага.

Никому не отправляй эти значения, не вставляй их в GitHub Issues и не присылай в чат.

## 3. Запусти сборку

1. Открой вкладку [Actions в репозитории](https://github.com/Lolokhoev/CLUB-GUESS/actions).
2. Выбери workflow **Build CLUB GUESS for Android and web**.
3. Нажми **Run workflow**, ветка — \`main\`.
4. После успешной сборки открой Artifacts и скачай \`CLUB-GUESS-1.0.0-android-release-candidate\`.
5. Внутри архива должен появиться \`release/CLUB-GUESS-1.0.0-signed.apk\`.

Если четыре секрета не заданы, workflow соберёт только debug APK и неподписанные Release APK/AAB. Он не должен выдавать их за готовые к публикации.

## 4. Первый релиз через APK

В RuStore Console выбери загрузку APK и используй **подписанный** \`CLUB-GUESS-1.0.0-signed.apk\`. Не загружай debug APK или файл с названием \`unsigned\`.

Проверь, что package ID \`ru.clubguess.game\` свободен до создания карточки. После первой публикации менять package ID нельзя.

## Если выбираешь AAB

Текущий workflow выдаёт \`CLUB-GUESS-1.0.0-unsigned.aab\` как технический кандидат. Для публикации AAB в RuStore одной подписи AAB недостаточно: RuStore требует отдельный сертификат ключа загрузки и PEPK ZIP с подписью приложения. Создание этих файлов выполняется по команде с уникальным encryption key, который RuStore показывает в форме загрузки подписи.

Официальная инструкция: https://www.rustore.ru/help/developers/publishing-and-verifying-apps/app-publication/new-version-app/upload-aab

Для первого релиза проще начать с подписанного APK. Не создавай новый keystore для каждого обновления.
