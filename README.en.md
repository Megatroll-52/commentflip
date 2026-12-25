# CommentFlip

[На русском](README.md) · [Download CommentFlip 3.2.1](https://github.com/Megatroll-52/commentflip/releases/download/v3.2.1/CommentFlip-3.2.1.zip) · [Privacy and permissions](docs/privacy.md#privacy-and-permissions)

Translate **your own YouTube comments and replies** right where you type. Click **Перевести** (Translate) next to GIF and review the result before posting. To undo the translation, click **Вернуть оригинал** (Restore original) before you make any edits.

![Translating a comment into English and restoring the original](docs/media/demo.gif)

*This demo shows Local AI working offline on a test page. The controls are in Russian.*

## Install in Chrome on your computer

1. [Download the ZIP](https://github.com/Megatroll-52/commentflip/releases/download/v3.2.1/CommentFlip-3.2.1.zip) and extract it. Keep the `CommentFlip` folder in place after installation.
2. Open `chrome://extensions/` and enable **Developer mode**.
3. Click **Load unpacked** and select the `CommentFlip` folder containing `manifest.json`.
4. Refresh YouTube and start writing a comment on a video or Short.

**Upgrading from 3.2.0?** Disable the old copy and install 3.2.1 in a separate folder. It has a new, stable ID. If you use Local AI, download the model once more. [Update instructions](extension/INSTALL.txt)

## Choose a translation mode

Neither mode requires an account or an API key.

**Basic** is on by default and translates into English. Click **EN** to choose from 35 languages.

**Local AI** translates Russian into English on your computer. It can use the video title and the comment you're replying to for context. Click **AI → Скачать** (Download). Local AI turns on automatically once the 1.31 GB download finishes.

**When does CommentFlip send your draft online?** Basic mode tries Chrome's built-in translator first. If that doesn't work, CommentFlip sends your draft to MyMemory, an online translation service. This can also happen if Local AI is unavailable or can't translate your draft within 3 seconds. [Learn more](docs/privacy.md#privacy-and-permissions)

<details>
<summary>Screenshots of the AI and language menus</summary>

![Choosing a translation mode in dark mode](docs/media/local.png)

![Searching for a language in light mode](docs/media/languages.png)

</details>

## Example translation

> Не спит он, он просто моргает очень медленно.
>
> He's not asleep, he's just blinking really slowly.

[What we learned from testing 100 comments](docs/examples.md#english) · [Report an issue](https://github.com/Megatroll-52/commentflip/issues)

## Terms of use

[Free for personal, non-commercial use](LICENSE.txt) · [Third-party licenses](extension/runtime/NOTICE.txt)

CommentFlip is an independent project with no affiliation with YouTube or Google.
