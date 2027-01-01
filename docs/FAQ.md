# 离线便携版常见问题 · Portable Edition FAQ

[返回 README](../README.md) · [中文](#zh) · [English](#english)

<a id="zh"></a>
## 中文

下面涉及文件处理的操作都可以用内置的「试用示例」或「批量示例」验证，不需要真实合同或个人信息。开始前请先从 [Releases](https://github.com/liuguowei4/LocalDoc/releases/latest) 下载 **LocalDoc-Portable.zip**。

### 应该下载哪个 ZIP？

在 [Releases](https://github.com/liuguowei4/LocalDoc/releases/latest) 的 Assets 中点 **`LocalDoc-Portable.zip`**，解压到自己的文件夹，确认里面有 `LocalDoc.html` 和 `START.txt`；这就是可直接离线使用的便携版。不要选 GitHub 的 **Source code** 压缩包，那是源码，不含 `LocalDoc.html`。只有在本机运行过 `npm run release` 时，`releases/` 里才会另有 `LocalDoc-<版本>-web.zip`（自托管网页版，需要 Node.js 22.13+ 和 `node scripts/serve.mjs`）和 `LocalDoc-<版本>-source.zip`（源码）。步骤见[下载即用](../README.md#下载即用)；从源码运行或 Docker 部署见[本地开发与部署](../README.md#本地开发与部署)。

### 双击 `LocalDoc.html` 却在编辑器里打开，怎么办？

右键 `LocalDoc.html`，选择「打开方式」→ 新版桌面 Chrome 或 Edge；也可以先打开浏览器，再把文件拖进浏览器窗口。请先把整个 ZIP 解压出来再打开，不要直接在压缩包预览里双击，也不要用编辑器保存或修改 HTML。便携版面向新版桌面 Chrome 或 Edge，无需启动本地服务或修改浏览器安全设置。操作步骤见[下载即用](../README.md#下载即用)。

### 刷新或关闭页面前，怎样保留结果？

先点当前工具的导出按钮，等文件下载完成，再刷新、关闭页面或更换文件。切换工具会保留当次编辑，但刷新或关闭页面会丢弃未导出的工作，各工具的输出见[七个本地工具](../README.md#features)。合同对比的复核标记在更改文件或识别设置后清空，OCR 重新识别会覆盖手动修改，修改打码设置会重置复核标记；需要保留时先导出 PDF、TXT 或图片。历史记录和语言偏好保存在当前浏览器，移动 `LocalDoc.html`、换浏览器或清理数据后可能看不到；需要保留统计时在「历史记录」点「导出 CSV」。详见[下载即用](../README.md#quick-start)和[文件留在哪里](../README.md#文件留在哪里)。

### 如何离线识别日语？

先把 [tessdata_fast 的横排日语模型](https://github.com/tesseract-ocr/tessdata_fast/blob/88169441a5a6de8aa40939d709b3db1ab4270774/jpn.traineddata)保存到本机。打开「OCR 文字提取」，添加图片或 PDF，等默认识别结束或点「停止识别」。点「选择日语模型」，选取 `jpn.traineddata` 或它的 gzip 压缩文件。只接受上面链接的版本，校验失败时会保留原有文字。

模型仅用于当前文件中需要 OCR 的页面。要忽略 PDF 文字层，请选「整份 OCR」。关闭或更换文件会恢复内置中英文。智能脱敏和合同对比不使用这个模型。

### OCR 提取漏字或识别错了，怎样手动检查？

打开「OCR 文字提取」，添加文件或点「试用示例」，逐页对照左侧原始页面和右侧「提取结果」；发现漏字、错字或串行，直接在右侧文本框修改，确认后点「导出 TXT」。PDF 有文字层但图文混排、漏字较多时，切换到「整份 OCR」重新识别可见页面内容；重新识别会覆盖所有页的修改，先导出要保留的文字。操作说明见[七个本地工具](../README.md#features)的 OCR 一行。

### 脱敏自动识别漏掉了敏感信息，怎样手动检查？

打开「智能打码脱敏」，逐页查看预览；用「手动框选」直接拖动框选漏掉的位置，点已有遮罩可以移除误判。用页码下拉逐页检查，看到「本页未自动检出」时也要手动复核；检查中断或太慢时，可点「停止并手动复核」或「暂停检查」，扫描未完成时也可选「保留已有结果，手动复核」。需要重新识别时点「整份 OCR」：它会重新生成自动遮罩、保留手动框选并清除该文件的复核标记。页面自动检测覆盖中国大陆手机号、18 位身份证号、邮箱、银行卡号（含 IBAN）和金额，姓名、地址、手写内容等可能漏检；分享前打开导出件逐页核对。步骤见[发附件前，检查隐私并打码](../README.md#privacy-check)。

### 国际银行账号（IBAN）在哪个分类里？

勾选「银行卡号」可遮住识别到的 IBAN。v1.7.2 支持大写、小写和混合大小写。对于没有 `IBAN` 标注的号码，`NO86 1503 1234 567` 按银行账号处理，`PHONE NO 86 …` 后的中国大陆手机号归入「手机号码」。当 `NO` 和 `86` 分开时，程序还会参考账号标签和数字分组。识别不验证校验位。更改筛选后请核对国家代码和末尾字符，必要时手动补框。

旧版用户可[下载 v1.7.2 便携包](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.2/LocalDoc-Portable.zip)。升级前请先导出未保存的结果。

### 合同对比时 OCR 漏字，怎样检查？

打开「图片与 PDF 对比」，拖入原稿和修订稿，在「文字差异」勾选「整份 OCR」重新对比；页面下方提示使用了本地 OCR 或图文混排时，逐条对照左右原始页面。对没有读到文字的页面，切到「画面差异」检查签章、手写和版面；中途有插页或删页时，手动对齐两侧页码。更改识别设置或更换文件会清空复核标记，先导出 PDF 或 TXT 报告。步骤见[怎样核对两份合同？](../README.md#怎样核对两份合同)。

### 断网还能用吗？文件会不会上传？

断开网络后再打开便携版，在任一工具点「试用示例」即可验证：PDF 渲染、OCR、图片重编码和打包都在浏览器内完成。应用、字体、PDF 引擎和中英文 OCR 数据都打包在 `LocalDoc.html` 内，首次打开就能离线使用，不需要账号或云端 API，文件不会上传。处理记录只保存在当前浏览器，不保存原始文件或 OCR 全文；在共享设备上可在「设置」关闭「记录处理历史」，并在「历史记录」清空。详见[下载即用](../README.md#quick-start)和[文件留在哪里](../README.md#文件留在哪里)。

### 为什么历史记录或语言设置不见了？

把 `LocalDoc.html` 留在同一个文件夹，并用同一个浏览器打开；需要保留统计时，先在「历史记录」点「导出 CSV」（不含文件名）或记下页面上的数字。部分浏览器对本地文件的存储有限制：移动 HTML、换浏览器或清理浏览器数据后，旧历史和语言偏好可能看不到。历史记录只保存工具、时间、字节数和文件名（从 v1.6.1 起，智能打码脱敏的新记录用编号代替原名），不保存原文件；若提示「浏览器未能保存历史记录，导出不受影响」，导出仍可正常下载。历史页提示无法访问本地存储时，请在浏览器中允许此站点使用 IndexedDB，或换一个浏览器再试。共享设备上可在「设置」关闭「记录处理历史」，再到「历史记录」清空。详见[文件留在哪里](../README.md#文件留在哪里)。

## English

The tool steps below work with the built-in **Try sample** and **Batch sample** files; no real contract or personal data is needed. Start by downloading **LocalDoc-Portable.zip** from the [latest release](https://github.com/liuguowei4/LocalDoc/releases/latest).

### Which ZIP should I download?

On the [latest release](https://github.com/liuguowei4/LocalDoc/releases/latest), open **Assets** and click **`LocalDoc-Portable.zip`**, then extract it to your own folder. You should see `LocalDoc.html` and `START.txt`; this is the ready-to-use offline edition. Do not choose GitHub’s **Source code** archives: they contain source code only and no `LocalDoc.html`. Only if you ran `npm run release` locally will `releases/` also contain `LocalDoc-<version>-web.zip` (self-hosted web edition; requires Node.js 22.13+ and `node scripts/serve.mjs`) and `LocalDoc-<version>-source.zip` (source code). See [Download the portable ZIP](../README.md#download-the-portable-zip) for the download steps and [Developer quick start](../README.md#developer-quick-start) for running from source or Docker.

### Why does `LocalDoc.html` open in a text editor?

Right-click `LocalDoc.html` and choose **Open with** → a recent desktop version of Chrome or Edge. You can also open the browser first and drag the file into its window. Extract the whole ZIP before opening the file; do not run it from the archive preview or save it from a text editor. The portable edition targets recent desktop Chrome or Edge and needs no local server or browser security changes. See [Download the portable ZIP](../README.md#download-the-portable-zip).

### How do I keep my results before reloading or closing?

Click the current tool’s export button and wait for the download to finish before reloading, closing the page or replacing a file. Switching tools keeps your current edits, but reloading or closing discards work you have not exported; see [What you can do](../README.md#what-you-can-do) for each tool’s output. Review marks in a comparison are cleared when you change files or recognition settings, scanning OCR again replaces manual edits, and changing redaction settings resets review marks; export a PDF, TXT or images first if you need them. History and language preferences stay in the current browser; moving `LocalDoc.html`, switching browsers or clearing browser data can hide old entries. Select **Export CSV** in **History** (filenames are omitted) if you need to keep the statistics. See [Download the portable ZIP](../README.md#download-the-portable-zip) and the [English guide](../README.md#english).

### How do I read Japanese text offline?

Save the [tessdata_fast model for horizontal Japanese](https://github.com/tesseract-ocr/tessdata_fast/blob/88169441a5a6de8aa40939d709b3db1ab4270774/jpn.traineddata) to your device first. In **Extract Text (OCR)**, add an image or PDF. Wait for the first scan to finish or select **Stop scan**. Select **Choose Japanese model** and open `jpn.traineddata` or a gzip copy. Only the linked version is accepted. If validation fails, your text stays intact.

The model applies only to pages that need OCR in this file. Select **OCR all pages** to ignore a PDF text layer. Closing or replacing the file restores English and Chinese. Smart Redaction and contract comparison keep using the bundled models.

### How do I check and fix missed OCR text?

Open **Extract Text (OCR)**, add a file or select **Try sample**, and compare the original page on the left with **Extracted text** on the right, page by page. Type corrections directly in the text box, then select **Export TXT** after checking the pages. For a PDF with a text layer but mixed text and images, switch to **OCR all pages** to read the visible page content; scanning again replaces edits on every page, so export text you want to keep first. See [What you can do](../README.md#what-you-can-do) for the OCR tool.

### How do I add a redaction that OCR missed?

Open **Smart Redaction** and review every page in the preview. With **Draw mask** selected, drag over anything missed; click an existing mask to remove a false positive. Use the page selector to check pages that show **No automatic matches on this page**. If scanning is slow or incomplete, choose **Stop and review manually**, **Pause**, or **Keep partial results and review manually**. To scan again, choose **OCR all pages**: it regenerates automatic masks, keeps your manual masks and clears the file’s review mark. Automatic checks cover mainland Chinese mobile numbers, 18-character IDs, email addresses, payment card numbers, IBANs and amounts; names, addresses and handwriting can be missed. Open the exported copy and check every page before sharing. See [Checking attachments before sharing](../README.md#checking-attachments-before-sharing).

### Which category covers international bank account numbers (IBANs)?

Keep **Bank card number** selected to mask detected IBANs. LocalDoc v1.7.2 accepts uppercase, lowercase and mixed case. It treats an unlabeled `NO86 1503 1234 567` as a bank account and a Chinese number after `PHONE NO` as a phone. If `NO` and `86` are separated, nearby labels and digit grouping help decide. Check digits are not verified. Review the country code and the last characters after filtering and add masks if needed.

Using an older version? Export any unsaved work before opening the [v1.7.2 portable ZIP](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.2/LocalDoc-Portable.zip).

### How do I review OCR misses in a contract comparison?

Open **Image & PDF Compare**, add the original and revised files, and tick **OCR all pages** under **Text changes** to compare again. When the page notes mention local OCR or mixed content, check each change against both original pages. For pages with no readable text, switch to **Visual changes** to check signatures, handwriting and layout; realign pages manually after insertions or deletions. Changing recognition settings or files clears review marks, so export the PDF or TXT report first. See [Reviewing a contract](../README.md#reviewing-a-contract).

### Does it work offline? Are my files uploaded?

Turn off your network, open the portable edition and select **Try sample** in any tool to check. PDF rendering, OCR, image encoding and packaging all run in your browser. The app, fonts, PDF engine and English/Chinese OCR data are bundled in `LocalDoc.html`, so the first launch works offline with no account or cloud API, and files are not uploaded. History stays in the current browser and does not store original files or OCR text; on shared devices, turn off **Save activity history** in **Settings** and clear old entries in **History**. See [Download the portable ZIP](../README.md#download-the-portable-zip) and the [English guide](../README.md#english).

### Why did my history or language setting disappear?

Keep `LocalDoc.html` in the same folder and open it with the same browser; if you need to keep statistics, select **Export CSV** in **History** (filenames are omitted) or note the totals shown in the app. Some browsers limit storage for local files: moving the HTML file, switching browsers or clearing browser data can hide old history and language preferences. History stores tool names, times, byte counts and filenames (new Smart Redaction entries use numbers starting with v1.6.1), and never stores original files. If a toast says **Your file was exported, but the browser could not save this history entry**, the export still downloaded normally. If the History page says local storage is unavailable, allow IndexedDB for the page or try another browser. On shared devices, turn off **Save activity history** in **Settings** and clear old entries in **History**. See [Download the portable ZIP](../README.md#download-the-portable-zip).
