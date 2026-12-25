# CommentFlip

[На русском](README.md) · [Download 3.2.0](https://github.com/Megatroll-52/commentflip/releases/download/v3.2.0/CommentFlip-3.2.0.zip) · [Privacy and permissions](docs/privacy.md#privacy-and-permissions)

Translate **your own YouTube comments and replies** in the editor. Write a draft, click **Перевести** (Translate) next to GIF, and review the result. Click **Вернуть оригинал** (Restore original) before editing to undo the translation. You decide when to post.

![Translating a draft from Russian to English and restoring the original](docs/media/demo.gif)

*Recorded on a test page with the extension running offline and its local model already in memory. The extension's controls are in Russian.*

## Install in desktop Chrome

1. [Download CommentFlip-3.2.0.zip](https://github.com/Megatroll-52/commentflip/releases/download/v3.2.0/CommentFlip-3.2.0.zip) and extract it to a permanent location.
2. Open `chrome://extensions/` and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted `CommentFlip` folder containing `manifest.json`.
4. Reload YouTube and open the comment editor on a video or Short.

If you downloaded the repository, select [extension](extension) in step 3. No build step is required. Updates are manual. Replace the files in the same folder, reload the extension in Chrome, then reload YouTube.

## Translation modes

| | Basic | Local AI |
|---|---|---|
| Start | Enabled by default | **AI → Скачать** (Download). Activated automatically when ready |
| Languages | **EN** opens 35 target languages. Availability varies by provider | Russian to English |
| How it works | Chrome's built-in translator or MyMemory | Index-Translate 2B on your device. Can use the video title and the visible comment you're replying to |
| Download | Chrome may need a language pack | 1.31 GB from Hugging Face. Pause and resume supported |

No account or API key is required for translation. Use a recent desktop Chrome with enough memory and support for the necessary WebAssembly features. WebGPU is used where available. Speed varies by device.

**When drafts can go online.** If Local AI is unavailable, fails or exceeds its three-second budget, CommentFlip switches to Basic. If Chrome's built-in translator fails, draft text may be sent to MyMemory. Avoid confidential text. [See privacy and permissions](docs/privacy.md#privacy-and-permissions).

<details>
<summary>Screenshots · AI menu and language selection</summary>

**Dark theme · model ready**

![Basic and local modes](docs/media/local.png)

**Light theme · language search**

![Target language menu with English selected](docs/media/languages.png)

</details>

## Translation quality

Version 3.2 chooses instructions based on tone and subject. When time permits, the model may generate an alternative. Local rules check details such as numbers, tone and terminology, and can correct specific known errors. Review your translation before posting.

| Draft | Unedited 3.2 output | Notes |
|---|---|---|
| Ору, он ещё и за собой дверь прикрыл, будто ничего не случилось! | I'm dying, and he even closed the door behind him, as if nothing happened! | The opening conveys laughter. |
| Не спит он, он просто моргает очень медленно. | He's not asleep, he's just blinking really slowly. | The punchline survives. |
| Сорян за глупый вопрос, а оперативку потом можно будет докинуть? | Sorry for the dumb question, but can I still get the operating system later? | The writer meant *Can I add more RAM later?* The model picked the wrong computer term. |

[How 100 comments were tested](docs/examples.md#english) · [Report an issue](https://github.com/Megatroll-52/commentflip/issues)

## Usage terms

[Free for personal, non-commercial use](LICENSE.txt). Third-party components retain [their own licenses](extension/runtime/NOTICE.txt). CommentFlip is an independent project with no affiliation with YouTube or Google.
