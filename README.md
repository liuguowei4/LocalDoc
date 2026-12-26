<div align="center">
  <img src="./public/favicon.svg" width="68" alt="LocalDoc" />
  <h1>LocalDoc</h1>
  <p><strong>🟢 100% Local & Offline · Zero Cloud Upload</strong><br/>100% 本地离线处理 · 文件不离开你的设备</p>
  <p>一个 HTML 文件，七个离线工具。多页合同逐字对比，水印与脱敏支持单页或整份导出，还可合并拆分 PDF、图片与 PDF 互转、批量压缩和中英文 OCR。</p>
  <p>Open-Source Privacy-First Local PDF &amp; Document Toolkit — Free Alternative to Smallpdf &amp; Adobe Acrobat</p>
  <p><strong><a href="https://github.com/liuguowei4/LocalDoc/releases/tag/v1.4.1">v1.4.1</a></strong> · Local &amp; offline · English / 简体中文 · MIT</p>
  <h3><a href="https://github.com/liuguowei4/LocalDoc/releases/latest/download/LocalDoc-Portable.zip">⬇ 下载便携版 · Download LocalDoc</a></h3>
  <p>解压后双击 <code>LocalDoc.html</code>，无需安装。<br/>Extract the ZIP and open <code>LocalDoc.html</code>. No setup required.</p>
  <p><a href="https://github.com/liuguowei4/LocalDoc/releases/latest">版本说明 / Release notes</a> · <a href="#quick-start">快速启动</a> · <a href="#features">功能演示</a> · <a href="#compare">工具对比</a> · <a href="#english">English</a> · <a href="./LICENSE">MIT License</a></p>
</div>

**v1.4.1 · 只想发合同的第 3 页？** 在「图片与 PDF 水印」或「智能打码脱敏」中翻到第 3 页，选择「PDF · 当前页」就能单独保存。需要整份图片时，选择「PNG · 全部页面」，一次下载按页码排列的 ZIP。

**New in v1.4.1** · Save one watermarked or redacted page as a PDF or PNG. Export the full document as one PDF or a ZIP of numbered PNGs. [English guide](#english)

**「不得转让」少了一个「不」，你能一眼看出来吗？** 试试「图片与 PDF 对比」。放入两份合同，点击一处文字差异，左右两边会分别跳到对应页，方便核对金额、期限和条款。

**Compare multi-page contracts offline.** Select a change to see the original and revised wording side by side, even when the page numbers differ.

![虚构服务合同的逐字对比，左侧显示原稿，右侧列出四处变化](./docs/demo-compare.png)

<details>
<summary>查看合并、脱敏和压缩演示 · Watch the toolkit demo</summary>

![Demo Preview](./docs/demo.gif)

[用自己的录屏或截图替换演示](./docs/RECORDING.md) · [How to update the preview](./docs/RECORDING.md#english)

</details>

<a id="quick-start"></a>
## 快速启动

### 下载即用

1. 下载 **[LocalDoc-Portable.zip](https://github.com/liuguowei4/LocalDoc/releases/latest/download/LocalDoc-Portable.zip)**。在 [Releases](https://github.com/liuguowei4/LocalDoc/releases/latest) 中请选择同名附件，GitHub 的 Source code 是源码包。
2. 将 ZIP 解压到自己的文件夹，双击 **`LocalDoc.html`**。如果默认打开了文本编辑器，右键选择新版桌面 Chrome 或 Edge。
3. 右上角可以切换 **English / 中文**。在首页选一个工具，点击「试用示例」。第一次打开就能离线操作，无需安装 Node.js 或 Docker。

**第一次试用**　打开「图片与 PDF 对比」，点「试用示例」。虚构合同中有四处变化，涵盖改价、缩短付款期限、删除否定词和新增条款。无需准备或上传真实合同。

便携版将应用、字体、PDF 引擎和中英文 OCR 数据放在同一个 HTML 文件内。无需开启本地服务或修改浏览器的安全选项。**导出后再刷新或关闭**。部分浏览器对本地文件的存储有限制，移动 HTML、换浏览器或清理数据后可能看不到旧历史和语言偏好。

<details>
<summary>可选 · 验证下载文件的 SHA-256</summary>

同一版本的 [校验文件](https://github.com/liuguowei4/LocalDoc/releases/latest/download/LocalDoc-Portable.zip.sha256) 包含 ZIP 的 SHA-256。在下载目录用 PowerShell 运行 `Get-FileHash .\LocalDoc-Portable.zip -Algorithm SHA256`，或在 macOS / Linux 终端运行 `shasum -a 256 LocalDoc-Portable.zip`，核对两处哈希值。

</details>

### 本地开发与部署

以下方式适合开发或自托管。启动后访问 **[本地工作台](http://127.0.0.1:3000/)**。不需要账号、数据库或 API 密钥。

#### 从源码开发

在项目根目录使用 **Node.js 22.13+** 和 npm。首次安装通常需要联网取得依赖，安装脚本会将中英文 OCR 模型、PDF 字体和 WebAssembly 文件复制到本地。

```sh
npm ci
npm run dev
```

如果安装时禁用了 npm 生命周期脚本，启动前先运行 `node scripts/assets.mjs`。日常开发只需 `npm run dev`。

#### Docker 单容器

在含有 [Dockerfile](./Dockerfile) 的目录构建一次镜像。运行时由 [Nginx](./nginx.conf) 在容器的 80 端口提供静态文件。

```sh
docker build -t localdoc:local .
```

已有本地镜像后，一条命令启动，仅允许本机访问。

```sh
docker run --rm -p 127.0.0.1:3000:80 localdoc:local
```

若要从局域网其他设备访问，可将端口映射改为 `-p 3000:80`。这会扩大监听范围。浏览器仍在访问者自己的设备上处理文档。

#### 生产构建与发行包

已执行 `npm ci` 后，运行以下命令即可在本机托管生产版。请先停止占用 3000 端口的开发服务。

```sh
npm run build
npm start
```

运行 `npm run release`，可在 `releases/` 生成独立便携包、校验文件、源码包及供自托管的 `-web.zip`。只有自托管 Web 包需要用 Node.js 运行 `node scripts/serve.mjs`。随包提供的 `dist/index.html` 需要通过服务访问。

用 `npm run test:portable` 单独验证便携包。测试仅提取其中的 `LocalDoc.html`，在全新且已断网的浏览器环境内检查版本号、中英文合同对比报告、画面差异、水印和脱敏的单页 PDF 与多页 PNG 压缩包、其他工具的样例导出、历史记录及语言切换。[发布流程](./.github/workflows/release.yml) 只会在推送与 package.json 版本一致的稳定版标签（如 `v1.4.1`）并通过检查后发布便携 ZIP 和校验文件。

<a id="features"></a>
## 七个本地工具

工作台支持简体中文与英文，以及浅色、深色和跟随系统。首次打开根据浏览器选择语言，手动切换会保留当次编辑。将文件拖到首页，应用会按格式和文件数量推荐工具。按 `Ctrl / ⌘ + K` 搜索工具，方向键选择，回车打开。也可以点工具卡片，再点「试用示例」。表中链接适用于本地服务，便携版直接在应用内操作。

**先选互转或压缩，再拖入文件。** 拖入图片会自动切到「图片转 PDF」或「图片压缩」，拖入 PDF 会切到「PDF 转图片」或「PDF 压缩」。图片和 PDF 请分批添加。也可以用页面上方的按钮手动切换，各模式独立保留本次会话中的文件和编辑。

直接打开 `#convert` 时，默认选中「图片转 PDF」。已有书签 `#toPdf`、`#toImages`、`#images` 和 `#compress` 仍可直达对应模式。

| 工具 | 怎么操作 | 结果 |
| --- | --- | --- |
| [图片与 PDF 对比](http://127.0.0.1:3000/#compare) | 选择原稿和修订稿，可混选图片、PDF。点击文字差异跳转到对应页，切到画面差异检查签章 | 逐字高亮增删改，可导出含页码、原文和上下文的 TXT 报告 |
| [PDF 合并与拆分](http://127.0.0.1:3000/#pdf) | 拖入多份文件，在缩略图网格里拖拽排序、预览、旋转、删页或撤销，再选择合并、按范围拆分或逐页拆分 | 单份 PDF 或多份 PDF 的 ZIP，扫描件可选压缩 |
| [图片与 PDF 互转](http://127.0.0.1:3000/#convert) | [图片转 PDF](http://127.0.0.1:3000/#toPdf) 可排序、旋转、设置纸张和边距。[PDF 转图片](http://127.0.0.1:3000/#toImages) 每次导入一份 PDF，选择页码及 72、108 或 144 dpi | 图片合成一份 PDF，每张图占一页，透明区域填白。PDF 页面导出为 JPG 或 PNG，可单张下载或打包 ZIP |
| 图片与 PDF 压缩 | [图片压缩](http://127.0.0.1:3000/#images) 支持批量压缩、JPG / PNG / WebP 格式互转和滑动对比。[PDF 压缩](http://127.0.0.1:3000/#compress) 可为每份输出设置体积上限 | 单份 PDF 直接下载，多份输出打包为 ZIP。每张图片或每份 PDF 单独核验大小 |
| [OCR 文字提取](http://127.0.0.1:3000/#ocr) | 读取图片或 PDF，逐页查看和校对，可切换整份 OCR | 复制文字或导出 UTF-8 TXT，不保留排版 |
| [图片与 PDF 水印](http://127.0.0.1:3000/#watermark) | 选入职、租房、办理业务等用途或自定义文字，选填有效日期，调颜色、字号、角度、间距和不透明度 | 带水印的扁平化 PDF 或 PNG，可选全部页面或当前页 |
| [智能打码脱敏](http://127.0.0.1:3000/#redact) | 每次打开一个 PDF 或图片。自动检测中国大陆手机号、18 位身份证号、邮箱、银行卡号和金额。逐项复核、手动补框，切换纯黑、马赛克或高斯模糊 | 遮盖已框选区域，按全部页面或当前页导出扁平化 PDF 或 PNG |

在[历史记录](http://127.0.0.1:3000/#history)中可按文件名搜索、按工具筛选，查看导出时间、体积变化和累计统计。支持单条删除或全部清空。

### 水印和脱敏怎么导出？

打开图片或 PDF 后，两个工具都默认选择「PDF · 全部页面」。导出格式旁会显示总页数、当前页码或 ZIP 内的图片数量。取消导出会保留当前编辑。

| 导出格式 | 下载内容 |
| --- | --- |
| PDF · 全部页面 | 按原页序生成一份 PDF |
| PDF · 当前页 | 只保存预览中的这一页，生成单页 PDF |
| PNG · 全部页面 | 每页一张 PNG，按 `p001`、`p002` 编号打包成 ZIP，单页也会打包 |
| PNG · 当前页 | 直接下载预览页的 PNG 图片 |

脱敏时，所选范围内至少要有一个遮罩。**导出全部页面会保留未打码页面的原画面**，可以点击提示中的页码跳转复核。即使每页都有遮罩，也请检查是否漏掉敏感内容。

### 怎样核对两份合同？

**多页合同一次比完。** 如果修订稿在中间插入了一页，同一条款可能从第 2 页移到第 3 页。点击差异时，两边会各自定位到原文所在页。

1. 左侧放原稿，右侧放修订稿。文字模式按全文比较，默认忽略空白和换行。需要核对空格时可取消勾选。选择一处差异，两侧会分别跳到对应页。
2. PDF 优先使用文字层，无文字页和图片自动运行本地 OCR。图文混排、文字层不完整时，选「整份 OCR」复核。复杂表格、低清扫描或大段重写可能导致误识、错序或整段标记。
3. 用「画面差异」逐页检查签章、手写和版面。可分别调整两侧页码，粉色只标出当前两页缩放对齐后的像素差异。扫描偏移、压缩也会影响结果。

**未发现文字差异不能证明文件完全一致。** 请核对原件。TXT 报告只记录文字差异，可能包含合同原文，请妥善保存。

### 如何一次压缩多份 PDF？

1. 把多份 PDF 拖进「图片与 PDF 压缩」。默认选中 **分别压缩**，每份文件独立保留修改后的页序、旋转和删页结果。若要按当前页序生成一份 PDF，选择 **合并压缩**。
2. 设定每份 PDF 的大小上限，核对导出数量。无法读取的文件会有提示，已删光页面的文件会跳过。若某份 PDF 压缩后仍超限，界面会指出文件名并暂停整批导出。调高上限或拆分后可重试。
3. 点击 **导出 ZIP**。同名文件自动编号，例如 `合同.pdf` 和 `合同 (2).pdf`。特殊字符和过长的文件名会做兼容处理。请解压到新文件夹，避免覆盖原件。

只剩一份有效文件时，会直接下载 PDF。「PDF 合并与拆分」仍默认合并。

### 需要卡在上传上限以内？

打开「图片与 PDF 压缩」，拖入文件，启用「指定大小」。可以选 100 KB、200 KB、500 KB、1 MB、2 MB 或输入 1 KB 至 1024 MB 之间的目标。1 KB 按 1024 字节计算。每个输出文件单独核验，ZIP 外壳不计入。文件已经合规时可能保留原件，结果不一定接近上限。

- JPG、WebP 会尝试不同画质，必要时缩小尺寸。PNG 保持尺寸，超限的图片不会打包。需要更小文件时可换用 JPG 或 WebP。
- PDF 先尝试保留文字层，超限再将页面重绘成 JPG，可能失去可搜索文字和链接。仍超出目标会停止本次导出。请提高上限或分成几份。
- 用途水印和日期只做可见标注，不会遮盖原文或自动让文件过期。OCR 默认优先读取已有文字层，图文混排可切到「整份 OCR」后复核。导出前请保存原件。

**拆分例子**　拖动页面排好顺序，选「按范围拆分」，页码从当前网格的第 1 页算起。

| 输入 | 下载内容 |
| --- | --- |
| `2-4` | 一个 PDF，含第 2、3、4 页 |
| `1+3+5` | 一个 PDF，含第 1、3、5 页 |
| `1-3,4+6` | 一个 ZIP，内有两份 PDF，分别是第 1 至 3 页和第 4、6 页 |

按 `Ctrl / ⌘ + O` 可选择文件。整理 PDF 时，按空格选中页面，用方向键移动，再按空格放下。切换工具保留当次编辑，刷新或关闭页面会丢弃未导出的工作。

<a id="compare"></a>
## 与常用在线工具对比

| 使用体验 | LocalDoc | Smallpdf | iLovePDF |
| --- | --- | --- | --- |
| 免费使用 | MIT 开源，无账号、无每日配额 | 免费版有每日下载限制，Pro 提供不限次下载 | Basic 限制文档处理量，Premium 提供不限量处理 |
| 合同脱敏 | 自动框选五类信息，可按类别开关并手动补框 | 可选中文字或区域后永久移除 | 提供文字搜索、选区和智能脱敏 |
| 扫描件 | 在脱敏工具内自动运行本地简体中文和英文 OCR | 提供 PDF OCR 工具，免费版有下载限制 | 无可选文字时，脱敏页提示先运行 OCR 工具 |
| 使用方式 | 便携 HTML、本机服务、Docker 或自托管静态站点，文件在设备上处理 | 可直接打开网页使用脱敏工具 | 提供网页工具，Premium 也涵盖移动端和桌面端 |

对比依据为 [Smallpdf 套餐](https://smallpdf.com/pricing)与[脱敏说明](https://smallpdf.com/redact-pdf)、[iLovePDF 套餐](https://www.ilovepdf.com/pricing)与[脱敏说明](https://www.ilovepdf.com/redact-pdf)。套餐权益可能变化，以各自官网为准。LocalDoc 聚焦表中的高频任务，尚未提供 Office 互转、电子签章或可搜索 PDF 导出。

## 文件留在哪里

- **处理过程**　应用读取本地文件，在浏览器内执行 PDF 渲染、OCR、重编码和打包。识别引擎与语言包随应用提供，处理文件无需云端 API。可以查看 [资源准备脚本](./scripts/assets.mjs)与[本机静态服务](./scripts/serve.mjs)。
- **离线使用**　便携版内置离线资源，直接从文件打开。生产版在回环地址或 HTTPS 上会尝试缓存应用静态资源，缓存完成后可断网刷新。浏览器可能清理缓存，开发模式不注册离线缓存。
- **历史记录**　默认在当前浏览器的 IndexedDB 保存文件名、工具、时间及输入输出字节数，不写入原文件或 OCR 全文。偏好保存在 localStorage。共享设备上，建议先关闭记录并清空已有历史。关闭记录不会自动删除旧记录。
- **节省统计**　按导出记录累加文件数，重复导出会重复计数。OCR 提取 TXT 和文字对比报告不计节省体积。其他工具仅累计每次输出比输入少的字节数，图片打包不计 ZIP 外壳。拆分、删页也会改变统计值。

### 分享前请检查

**不可逆脱敏仅覆盖已经框选的区域。** 三种样式都会先覆盖原始像素。马赛克和高斯模糊使用独立生成的纹理。导出时逐页重绘，不复制原 PDF 的文字层、图层或批注。[查看实现](./src/features/redact/masks.ts)。自动识别可能误判或漏检，请逐页复核，手动补齐后再分享导出件。

<details>
<summary>查看画质、文件兼容性与尺寸限制</summary>

- 受密码保护的 PDF 请先解锁。普通合并尽量保留文字，签名、表单和书签可能失效。可选压缩会把页面转成 JPEG，无法再复制文字或点击链接，体积也可能增大。
- 脱敏画布的长边上限为 5000 像素，总像素约 1400 万，超大页面会缩小后导出。
- 批量图片工具每张上限 4000 万像素。JPG 透明区域填白，格式转换取动图首帧。PNG 无损优化仅对符合条件的图像重压缩像素数据，可能保留元数据。同格式处理后若未变小，会保留原件。

</details>

## 开发、测试与贡献

前端使用 Vite、React、TypeScript、Tailwind CSS、shadcn/ui 和 Lucide。PDF 处理使用 pdf-lib 与 PDF.js，图片使用 Canvas，OCR 使用 Tesseract.js。入口位于 [src/features](./src/features)，后台处理代码位于 [src/workers](./src/workers)。

```sh
npm test
npm run build
npm run test:e2e
```

Windows 默认使用已安装的 Chrome。其他平台请先运行 `npx playwright install chromium` 安装测试浏览器。Playwright 需要本机端口 24197 和 24198。测试覆盖 [22 张图片的 ZIP 与像素检查](./tests/images.spec.ts)、[PDF 排序与拆分](./tests/pdf.spec.ts)、[脱敏导出的文字层](./tests/redact.spec.ts)及[断网重载](./tests/offline.spec.ts)。

如果 LocalDoc 帮你处理了第一份文档，欢迎点个 **Star**。遇到识别遗漏或兼容问题，欢迎在 Issues 里附上浏览器版本、复现步骤与合成样例。请勿上传真实合同、证件或客户资料。

### 手动检查 macOS 和 Windows 浏览器兼容性

维护者可以用 [TestingBot smoke tests](https://github.com/liuguowei4/LocalDoc/actions/workflows/testingbot.yml) 检查网页版。首次运行前，将 [TestingBot 账户](https://testingbot.com/members/user/edit) 的 Key 和 Secret 分别保存为仓库的 [Actions 机密](https://github.com/liuguowei4/LocalDoc/settings/secrets/actions) `TB_KEY` 和 `TB_SECRET`。日常开发和发布都不需要这两个值。

点击 **Run workflow**，选择 `main` 和测试目标。默认的 `macos` 会在 macOS Tahoe 上依次调度 WebKit、Chrome 和 Firefox，最多同时运行两个浏览器。也可以单选 `macos-webkit`、`macos-chrome`、`macos-firefox`，或选 `windows` 检查 Windows 11 上的 Chrome 和 Firefox。

工作流构建当前版本，通过临时隧道访问 GitHub 运行器上的页面，用内置 PDF 检查页码范围、切换语言后输入是否保留，以及刷新后的语言设置。[测试用例](./tests/locale.spec.ts)只使用示例数据，开源计划的测试和构建记录会公开。WebKit 可用于排查 Safari 兼容性，正式版 Safari 和 macOS 安装包需另行验证。测试结果不会阻止发布。

## 路线图

以下为后续计划，欢迎在 Issues 讨论优先级。

- [ ] 基于 [Tauri v2 工程](./src-tauri/) 验证并发布 Windows `.exe` 和 macOS `.dmg` 安装包，完善签名和公证流程。
- [x] 简体中文与英文界面，独立 HTML 离线便携版。
- [x] 工具首页、图片与 PDF 互转、按大小压缩、图片与 PDF 水印和独立 OCR。
- [x] 多页合同逐字对比、图片与 PDF 混合对比、画面差异和文字报告导出。
- [x] 水印与脱敏统一支持单页和整份 PDF、单张 PNG 和按页编号的 PNG 压缩包。
- [ ] 文档隐私检查、元数据清理与批量脱敏。
- [ ] 增加更多 OCR 语言包，支持按需选择语言。
- [ ] 扩展 HEIC、AVIF 等图片格式，优先验证离线处理与色彩保真。

仓库已提供桌面窗口、图标和打包配置。在目标系统安装 [Tauri 平台构建依赖](https://v2.tauri.app/start/prerequisites/) 后，可用 `npm run tauri -- dev` 调试。Windows 构建命令为 `npm run tauri -- build --bundles nsis`，macOS 为 `npm run tauri -- build --bundles dmg`。

## 赞助与支持

<a href="https://testingbot.com/open-source?utm_source=oss-project&amp;utm_medium=logo">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://testingbot.com/badges/testingbot-logo-dark.svg">
    <img src="https://testingbot.com/badges/testingbot-logo.svg" alt="TestingBot" height="36">
  </picture>
</a>

感谢 [TestingBot](https://testingbot.com/open-source?utm_source=oss-project&utm_medium=mention) 通过开源计划为 LocalDoc 免费提供跨浏览器测试服务。

## 开源协议

LocalDoc 使用 [MIT License](./LICENSE)，允许使用、修改、再分发和商业使用，分发时请保留原版权及许可声明。第三方组件按各自的许可证分发，构建产物中包含 `dist/third-party.txt` 和 `dist/pdfjs/` 下的许可文件。

---

## English

**Seven tools in one offline HTML file.** LocalDoc v1.4.1 compares multi-page contracts character by character. You can also merge and split PDFs, convert between PDFs and images, batch compress files to a size limit, extract text with OCR, watermark documents and redact sensitive details. The interface and local OCR support English and Simplified Chinese.

### [Download the portable ZIP](https://github.com/liuguowei4/LocalDoc/releases/latest/download/LocalDoc-Portable.zip)

1. Download **LocalDoc-Portable.zip** from the [latest release](https://github.com/liuguowei4/LocalDoc/releases/latest). GitHub’s source archives are for developers.
2. Extract the ZIP and double-click **`LocalDoc.html`**. Use a recent desktop version of Chrome or Edge. The app, PDF engine and OCR models are bundled, so the very first run can be offline.
3. Open a tool from Home and select **Try sample**. The app follows your browser language initially. Switch between English and Chinese at the top right without losing edits.

**Try Image & PDF Compare.** Choose **Try sample** to spot a price change from $12,500 to $18,500, a shorter payment deadline, a missing “not” and a new clause. Text comparison covers both documents in full. Visual comparison highlights differences between the two pages you select.

No installer, server, Node.js or Docker is required for this edition. Browser storage for local files can vary. Moving the file or changing browsers can affect access to saved preferences and history. Export your work before reloading or closing the page.

![LocalDoc in English showing five sample redactions](./docs/demo-en.png)

### Developer quick start

From the repository root, use **Node.js 22.13+** and npm. The initial install normally needs internet access. It prepares the OCR models, fonts and WebAssembly files locally.

```sh
npm ci
npm run dev
```

Open [LocalDoc](http://127.0.0.1:3000/). Select a tool and click **Try sample** to try the built-in examples without opening a personal file. For production, stop the dev server, run `npm run build` and then `npm start`.

**Docker** uses one Nginx container. Build the image once, then reuse the second command to launch it on your computer.

```sh
docker build -t localdoc:local .
docker run --rm -p 127.0.0.1:3000:80 localdoc:local
```

### What you can do

Open **Image & PDF Converter** or **Image & PDF Compressor** and drop your files. LocalDoc picks the mode based on the file type. Add images and PDFs in separate batches. You can also switch modes using the buttons at the top. Each mode keeps its files and edits until you reload or close the page.

Opening `#convert` starts in **Images to PDF**. Existing bookmarks still work. Use `#toPdf` or `#toImages` for either conversion direction, and `#images` or `#compress` for image or PDF compression respectively.

| Workflow | Try it |
| --- | --- |
| Image & PDF Compare | Open two PDFs or images in any combination. Select a change to jump to the corresponding pages. Review additions, deletions and edits, then export a TXT report with page references and context. |
| PDF Merge & Split | Drag thumbnails to reorder, rotate or delete pages. Split `1-3,4+6` into two documents in a ZIP. Optional scan compression rasterizes pages and removes selectable text and links. |
| Image & PDF Converter | **Images to PDF** lets you reorder and rotate photos, choose page size, margins and JPEG quality. Transparent areas become white. **PDF to Images** takes one PDF at a time. Choose pages and export PNG or JPG at 72, 108 or 144 dpi, individually or in a ZIP. |
| Image & PDF Compressor | **Image compression** supports batch conversion between JPG, PNG and WebP, a comparison slider and ZIP downloads. **PDF compression** sets a size limit per output PDF. It tries to retain text first, then rasterizes if needed. If any PDF still exceeds its limit, the export stops. |
| Extract Text (OCR) | Review and edit each page, copy text or export UTF-8 TXT. PDFs use existing text when available. Choose OCR all pages for mixed content. |
| Image & PDF Watermark | Repeat a purpose and optional date on a PDF or image. Adjust color, opacity, angle, size and spacing. The date is a visible label only. |
| Smart Redaction | Detect mainland Chinese mobile numbers, 18-character IDs, email addresses, payment card numbers and monetary amounts. Review suggested boxes, draw missing ones and choose black, mosaic or Gaussian blur. |

**Watermark and redaction exports in v1.4.1.** Both tools default to **PDF · All pages**. Save the current page as a PDF or PNG, or choose **PNG · All pages** for a ZIP with one numbered PNG per page, even for a single image. Cancelling an export keeps your edits.

**Batch PDF compression** defaults to **Separate PDFs**. Each document keeps its own edits, including page order, rotations and deletions. Check the output count before exporting. LocalDoc flags unreadable files and skips documents with no pages left. If a PDF exceeds the limit, the batch stops and shows the file name. Raise the limit or split the document and retry.

Only one PDF left? It downloads directly. ZIP entries use the original names where possible, with numbers added for duplicates. Extract to a new folder to avoid overwriting originals. **PDF Merge & Split** still merges by default.

**Review both originals.** Text comparison ignores whitespace by default and uses local OCR for scans. Use **OCR all pages** for mixed content. OCR and complex layouts can introduce errors. Matching text alone does not establish that the files are identical. Use **Visual changes** to check each pair of pages for signatures and handwriting. Resizing or scan alignment can affect the highlights. Text reports can contain sensitive excerpts.

In **History**, search and delete local entries or disable future logging in **Settings**. Browser storage contains file names, tool names, timestamps and byte counts. It excludes the original files and OCR text.

Drop files on Home to see compatible tools, or use **Ctrl / ⌘ + K** to search. Size limits apply per image or PDF before ZIP packaging (1 KB = 1,024 bytes). JPG and WebP may be resized. PNG preserves dimensions, and oversized images are excluded. Review image quality before sharing.

**Check every page before sharing.** A watermark does not conceal private information. Detection can miss sensitive fields. All three redaction styles overwrite the selected pixels before adding any texture. Exported PDFs are flattened, with no original text layer or annotations. Redaction requires at least one mask in the selected range. When exporting all pages, pages without masks remain visible. Use the page link in the warning to review them.

All processing assets ship with the application. The local server works without internet access once dependencies are installed. Production builds also cache static assets for offline reloads on localhost or HTTPS when browser storage permits. Refreshing discards unsaved edits.

### Build and contribute

Run `npm test` for unit tests. After `npm run build`, run `npm run test:e2e` with Chrome on Windows or Playwright Chromium elsewhere. Use `npm run release` to build the portable, web and source ZIPs with SHA-256 checksums. Run `npm run test:portable` to test the portable ZIP offline. [Preview instructions](./docs/RECORDING.md#english) explain how to record or regenerate the GIF.

The [Tauri v2 scaffold](./src-tauri/) is included. Native Windows and macOS releases, more OCR languages and additional image formats are planned. For bug reports, use synthetic documents and include your browser version and steps to reproduce.

### Manual browser checks

Set `TB_KEY` and `TB_SECRET` in [Actions secrets](https://github.com/liuguowei4/LocalDoc/settings/secrets/actions). Open [TestingBot smoke tests](https://github.com/liuguowei4/LocalDoc/actions/workflows/testingbot.yml), click **Run workflow** and select `main`. The default `macos` runs WebKit, Chrome and Firefox on macOS Tahoe. Choose one Mac browser to rerun it, or choose `windows` for Chrome and Firefox on Windows 11.

The [test](./tests/locale.spec.ts) opens the built-in PDF, checks page ranges and verifies that switching languages preserves edits and reloading preserves the language. Open source test runs and builds are public. Use only sample data. This workflow runs independently of releases. Testing desktop Safari itself or the native macOS app requires a separate check.

[MIT License](./LICENSE) © 2026 LocalDoc contributors. Keep the copyright and permission notices when redistributing the software.

### Sponsors and supporters

Thanks to [TestingBot](https://testingbot.com/open-source?utm_source=oss-project&utm_medium=mention) for giving LocalDoc free access to cross-browser testing through its open source program.
