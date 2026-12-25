# Данные и разрешения · CommentFlip 3.2.0

[English](#privacy-and-permissions) · [Главная](../README.md)

**Черновик может уйти в MyMemory даже в режиме «Локальный ИИ».** Если локальная модель не справилась или не успела, расширение автоматически включает базовый перевод. Передавать конфиденциальные сведения в переводчик не стоит.

| Что происходит | Какие данные используются |
| --- | --- |
| Открываете редактор YouTube | Расширение находит поле и следит за его изменениями. Установленная модель может запуститься заранее. Ввод сам по себе не отправляет текст на перевод. |
| Нажимаете «Перевести» | Расширение определяет язык черновика. При локальном переводе с русского на английский модель может получить заголовок видео и фрагмент видимого комментария, на который вы отвечаете. |
| Работает базовый режим | Сначала расширение пытается перевести текст средствами Chrome. Браузер может загружать языковые пакеты. Если встроенный перевод недоступен или завершился ошибкой, расширение отправляет текст частями в [MyMemory](https://mymemory.translated.net/) через HTTPS GET. В URL запроса входят фрагмент черновика и языковая пара. Заголовок ролика и чужая реплика отдельно сервису не передаются. |
| Нажимаете «Скачать» | С [Hugging Face](https://huggingface.co/IndexTeam/Index-Translate-2B-GGUF) и серверов доставки загружаются проверяемые по SHA-256 части модели. В запросах на скачивание нет текста комментария. |
| Отменяете перевод | Расширение сохраняет текущий текст и игнорирует запоздалый результат. Уже отправленный запрос отозвать нельзя. |

Внешние сервисы получают обычные сетевые данные, в том числе IP-адрес. Их обработка регулируется условиями этих сервисов. Само расширение не собирает аналитику, не хранит историю переводов на диске и не публикует комментарии. Исходный текст для отмены хранится в памяти редактора. Правила самого YouTube применяются к работе сайта независимо от расширения.

Chrome сохраняет выбранный язык, режим и состояние модели в локальном хранилище расширения, а веса модели — в IndexedDB. Чтобы удалить скачанную модель, откройте **AI → Удалить** и подтвердите действие. Чтобы удалить само расширение и его локальные данные, удалите CommentFlip на `chrome://extensions/`.

### Разрешения

- Доступ к `www.youtube.com` и `youtube.com` нужен для кнопок, содержимого редактора и контекста ответа.
- `storage` сохраняет настройки и состояние модели, `unlimitedStorage` позволяет разместить модель объёмом 1,31 ГБ.
- `offscreen` позволяет использовать одну скрытую страницу для локальных вычислений в нескольких вкладках.
- Доступ к `api.mymemory.translated.net` нужен для резервного перевода. Доступ к `huggingface.co`, `*.xethub.hf.co` и `*.cdn.hf.co` нужен для получения модели.

Вопросы можно задать в [Issues](https://github.com/Megatroll-52/commentflip/issues). Обращения публичны. Заменяйте личные данные вымышленными примерами.

## Privacy and permissions

[English overview](../README.en.md)

**Drafts may reach MyMemory even when Local AI is selected.** If the model is unavailable, times out or fails validation, the extension automatically tries the basic translation path. Avoid confidential text.

- On YouTube, the extension detects comment fields, monitors edits and may warm up the installed model. Typing alone does not submit a translation request.
- When you request a translation, the extension detects the source language. Local Russian-to-English translation may use the video title and an excerpt of the visible comment you are replying to.
- Basic mode tries Chrome's built-in translator first. Chrome may download language packs. If that fails, the extension can send chunks of draft text and the language pair as HTTPS GET query parameters to [MyMemory](https://mymemory.translated.net/). The extension does not attach the video title or parent comment to those requests.
- Choosing Download retrieves SHA-256-checked model data from [Hugging Face](https://huggingface.co/IndexTeam/Index-Translate-2B-GGUF) and its delivery hosts. These requests do not include your draft.
- Cancelling ignores late results. Requests already transmitted cannot be recalled. External services receive ordinary network information such as your IP address and apply their own policies.

CommentFlip has no analytics, does not save a translation history to disk and never posts your comment. Undo uses the draft kept in memory. YouTube's own processing is separate.

Chrome stores the language, mode and model state locally using `storage`. Model weights are stored in IndexedDB using `unlimitedStorage` for the 1.31 GB download. Use **AI → Удалить** and confirm to remove the model. Remove the extension at `chrome://extensions/` to clear its local data.

The extension runs on the two YouTube hosts above and uses `offscreen` for a shared local inference page. Network permissions cover the MyMemory API and the Hugging Face download hosts listed above. [Issues](https://github.com/Megatroll-52/commentflip/issues) are public. Please use fictional examples.
