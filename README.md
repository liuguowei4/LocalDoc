<div align="center">
  <img src="./public/favicon.svg" width="68" alt="LocalDoc" />
  <h1>LocalDoc</h1>
  <p><a href="https://testingbot.com/open-source?utm_source=oss-project&amp;utm_medium=badge"><img src="https://testingbot.com/badges/tested-with-testingbot.svg" alt="Tested with TestingBot" /></a></p>
  <p><strong>🟢 100% Local & Offline · Zero Cloud Upload</strong><br/>100% 本地离线处理 · 文件不离开你的设备</p>
  <p>解压后双击一个 HTML 文件，离线处理 PDF 和图片。逐字对比合同、批量打码、翻转扫描件、提取文字，合并拆分、压缩、互转和加水印。</p>
  <p>Open-Source Privacy-First Local PDF &amp; Document Toolkit — Free Alternative to Smallpdf &amp; Adobe Acrobat</p>
  <p><strong><a href="https://github.com/liuguowei4/LocalDoc/releases/tag/v1.7.2">稳定版 · Stable v1.7.2</a></strong> · Local &amp; offline · English / 简体中文 · MIT</p>
  <h3><a href="https://github.com/liuguowei4/LocalDoc/releases/latest/download/LocalDoc-Portable.zip">⬇ 下载便携版 · Download LocalDoc</a></h3>
  <p>解压后双击 <code>LocalDoc.html</code>，无需安装。<br/>Extract the ZIP and open <code>LocalDoc.html</code>. No setup required.</p>
  <p><a href="https://github.com/liuguowei4/LocalDoc/releases/latest">版本说明 / Release notes</a> · <a href="./docs/CHANGELOG.md">更新日志 / Changelog</a> · <a href="#quick-start">快速启动</a> · <a href="#features">功能演示</a> · <a href="#compare">工具对比</a> · <a href="#english">English</a> · <a href="./LICENSE">MIT License</a></p>
  <p><a href="https://github.com/liuguowei4/LocalDoc/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22">🌱 新手任务 / Good first issues</a> · <a href="./CONTRIBUTING.md">贡献指南 / Contribute</a> · <a href="#community">贡献者 / Contributors</a></p>
</div>

**[v1.7.2 · 智能脱敏增强版](https://github.com/liuguowei4/LocalDoc/releases/tag/v1.7.2)**　发票上的国际银行账号（IBAN）大小写混排也能识别。想保留收款账号、只遮联系电话？勾选「手机号码」，取消「银行卡号」，再逐页检查预览。[查看示例](#privacy-check)

**[v1.7.2 · Enhanced Smart Redaction](https://github.com/liuguowei4/LocalDoc/releases/tag/v1.7.2)**　Redact IBANs in any letter case. LocalDoc now uses nearby labels and digit grouping to tell Norwegian accounts from Chinese mobile numbers. [English guide](#english) · [Examples](#checking-attachments-before-sharing)

![三张示例图批量转换为 WebP，长边设为 1280 px，可滑动对比画质](./docs/demo-compression.png)

<details>
<summary>批量检查隐私与打码 · Check and redact attachments</summary>

**合同里的手机号打码了，文件属性里还留着谁的名字？** 把合同、付款通知和照片一起拖进[智能打码脱敏](#privacy-check)。除了页面上的敏感信息，还能检查 PDF 作者、批注、附件和照片定位信息。

![批量检查虚构合同、付款通知和图片，复核遮罩及元数据](./docs/demo-privacy.png)

</details>

<details>
<summary>多页合同逐字对比 · Compare contracts</summary>

**「不得转让」少了一个「不」，你能一眼看出来吗？** 在「图片与 PDF 对比」放入原稿和修订稿，按金额、日期与期限、百分比或否定词筛选。点击差异，左右两边会分别跳到对应页。切到「画面差异」检查签章与版面，再回到「文字差异」导出 PDF 或 TXT 报告。

![两页虚构合同的五处差异，原价 12,500 元与修订价 18,500 元并排高亮](./docs/demo-compare.png)

</details>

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

遇到选错 ZIP、HTML 没有用浏览器打开、刷新前保存或 OCR 漏字复核的问题，见[离线便携版常见问题](./docs/FAQ.md#zh)。

**第一次试用**　打开「智能打码脱敏」→「批量示例」。等三份文件检查完成，选中付款通知，查看作者和标题标签，复核第一页的金额和第二页的邮箱。点「导出 ZIP」，核对范围后确认导出，再下载 TXT 检查报告，对照文件编号查看结果。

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

用 `npm run test:portable` 单独验证便携包。测试仅提取其中的 `LocalDoc.html`，在全新且已断网的浏览器环境内检查版本号、页面翻转、仅打印印章提示、欧元金额、混合大小写 IBAN 和无标签挪威账号的遮罩、按类别筛选手机号、日语模型版本提示、中英文合同对比报告、画面差异、水印和脱敏的单页 PDF 与多页 PNG 压缩包、混合批量脱敏、匿名报告、图片长边、PDF 超限提示、筛选重置、CSV 导出及语言切换。[发布流程](./.github/workflows/release.yml) 只会在推送与 package.json 版本一致的稳定版标签并通过检查后发布便携 ZIP 和校验文件。

<a id="features"></a>
## 七个本地工具

工作台支持简体中文与英文，以及浅色、深色和跟随系统。首次打开根据浏览器选择语言，手动切换会保留当次编辑。将文件拖到首页，应用会按格式和文件数量推荐工具。按 `Ctrl / ⌘ + K` 搜索工具，方向键选择，回车打开。也可以点工具卡片，再点「试用示例」。表中链接适用于本地服务，便携版直接在应用内操作。

**先选互转或压缩，再拖入文件。** 拖入图片会自动切到「图片转 PDF」或「图片压缩」，拖入 PDF 会切到「PDF 转图片」或「PDF 压缩」。图片和 PDF 请分批添加。也可以用页面上方的按钮手动切换，各模式独立保留本次会话中的文件和编辑。

直接打开 `#convert` 时，默认选中「图片转 PDF」。已有书签 `#toPdf`、`#toImages`、`#images` 和 `#compress` 仍可直达对应模式。

| 工具 | 怎么操作 | 结果 |
| --- | --- | --- |
| [图片与 PDF 对比](http://127.0.0.1:3000/#compare) | 混选图片或 PDF，逐字高亮增删改。按重点、类型和复核状态筛选，自动检查各页画面 | A4 PDF 双栏报告或可复制的 TXT，含页码、上下文、重点标签和复核标记 |
| [PDF 合并与拆分](http://127.0.0.1:3000/#pdf) | 拖入多份文件，在缩略图网格里拖拽排序、预览、旋转、水平翻转、删页或撤销，再选择合并、按范围拆分或逐页拆分 | 单份 PDF 或多份 PDF 的 ZIP，扫描件可选压缩 |
| [图片与 PDF 互转](http://127.0.0.1:3000/#convert) | [图片转 PDF](http://127.0.0.1:3000/#toPdf) 可排序、旋转、设置纸张和边距。[PDF 转图片](http://127.0.0.1:3000/#toImages) 每次导入一份 PDF，选择页码及 72、108 或 144 dpi | 图片合成一份 PDF，每张图占一页，透明区域填白。PDF 页面导出为 JPG 或 PNG，可单张下载或打包 ZIP |
| 图片与 PDF 压缩 | [图片压缩](http://127.0.0.1:3000/#images) 支持批量压缩、JPG / PNG / WebP 格式互转和滑动对比。手动调画质时，JPG、WebP 可选长边上限（1280、1920 或 2560 px）。[PDF 压缩](http://127.0.0.1:3000/#compress) 可为每份输出设置体积上限 | 单份 PDF 直接下载，多份输出打包为 ZIP。每张图片或每份 PDF 单独核验大小 |
| [OCR 文字提取](http://127.0.0.1:3000/#ocr) | 内置中英文，可为当前文件导入横排日语模型。支持逐页校对和整份 OCR。多页同时显示本页和已处理页的字符数，编辑后自动更新 | 复制文字或导出 UTF-8 TXT，不保留排版 |
| [图片与 PDF 水印](http://127.0.0.1:3000/#watermark) | 选入职、租房、办理业务等用途或自定义文字，选填有效日期，调颜色、字号、角度、间距和不透明度 | 带水印的扁平化 PDF 或 PNG，可选全部页面或当前页 |
| [智能打码脱敏](http://127.0.0.1:3000/#redact) | 混合添加 PDF 和图片，检查元数据，自动检测中国大陆手机号、18 位身份证号、邮箱、银行卡号（含 IBAN）和金额。可手动补框，切换纯黑、马赛克或高斯模糊 | 单份可选页导出，多份可打包 ZIP。默认用编号命名，另可下载 TXT 检查报告 |

在[历史记录](http://127.0.0.1:3000/#history)中可按文件名搜索、按工具筛选，查看导出时间、体积变化和累计统计。点 **重置筛选** 可恢复原列表，记录、顺序和统计都保留。需要删除时，可单条删除或清空历史。

**导出 CSV** 按当前顺序每条任务写一行，包含 UTC 时间、工具标识、文件数和输入、输出、节省字节数。文件名和搜索词不会写入 CSV，导出也不会新增历史。

<a id="privacy-check"></a>
### 发附件前，检查隐私并打码

[智能打码脱敏](http://127.0.0.1:3000/#redact) 可混合添加 PDF、JPG、PNG 和 WebP。旧书签 `#privacy` 也会打开同一个工作台。点「试用示例」查看一份合同，或点「批量示例」体验三份文件的复核流程。

**核对国际银行账号（IBAN）**　勾选「银行卡号」后，`DE89 3704 0044 0532 0130 00` 这类账号会被一个遮罩完整覆盖。支持连写、空格分组和连字符分组。需要保留收款账号时，可取消「银行卡号」并继续勾选「手机号码」。

**同样是 `NO`，应该遮住哪一段？**　从 v1.7.2 起，识别 IBAN 不区分大小写。下表展示了默认全选时的遮罩范围。

| 文件中的文字 | 归入类别 | 打码预览 |
| --- | --- | --- |
| `de89370400440532013000` | 银行卡号 | `████████` |
| `gB29 nWbK 6016 1331 9268 19` | 银行卡号 | `████████` |
| `NO86 1503 1234 567` | 银行卡号 | `████████` |
| `PHONE NO 86 13800138000` | 手机号码 | `PHONE NO ████████` |

识别依据格式和上下文，不验证校验位。`NO` 与 `86` 分开、又缺少明确标签时，账号和电话可能难以区分。切换类别后请检查国家代码和末尾字符，必要时手动补框。

**核对金额**　`1.234,56 €`、`€ 1.234,56`、`1 234,56 EUR` 与 `₹12,34,567.00` 均可整笔识别。请核对遮罩是否盖到最后一位。OCR 可能漏读数字或插入空格，`10,12` 这样的列表也可能被当作金额。分享前请逐页补框或移除误选。

| 工作台里的文件 | 如何操作 | 导出结果 |
| --- | --- | --- |
| 一份 | 文件列表收起，预览区加宽。点「追加」保留当前编辑，点「更换文件」前请先导出要保留的修改 | 可选 PDF 或 PNG、全部页面或当前页，详见下表 |
| 两份及以上 | 自动显示文件列表和复核统计。可暂停、继续、追加、移除或重试。移除到只剩一份时，保留该文件的页码、遮罩和撤销记录 | 导出勾选文件的全部页面，PDF 生成 PDF，图片转为 PNG。多份副本打包为 ZIP，仅一份副本时直接下载 |

1. **检查元数据。** PDF 可检查作者、标题、XMP、批注或链接、附件、表单或签名等。照片可检查常见 EXIF、GPS、设备和附加文本。标签只显示类别，检查不完整时会提示。
2. **逐页复核。** 按类别调整遮罩，手动补框或移除误判。点「整份 OCR」可重新生成自动遮罩并保留手动画框。批量检查时，可标记已复核后跳到下一份。更改遮罩设置会重置复核标记。
3. **核对导出范围。** 批量导出包含所选文件的全部页面，单份的「当前页」设置暂不生效。「脱敏并清理」会跳过整份没有遮罩的文件，已选文件中没有遮罩的页仍然可见。**「仅清理元数据」不会应用任何打码，页面内容和可见批注都会保留。**
4. **保存副本和报告。** 默认用编号命名，关闭匿名命名可能暴露原文件名。即使只导出当前页，TXT 检查报告仍覆盖全部页面，按编号列出页码、类别、数量和复核状态，不含原文件名、原文或元数据值。

两种处理方式都会重绘页面。PDF 副本失去可搜索文字、链接、交互表单和数字签名，原件保持不变。自动检测可能漏掉姓名、地址、手写文字等内容，分享前请打开导出件再核对。

### 水印和单份脱敏怎么导出？

打开图片或 PDF 后，两个工具都默认选择「PDF · 全部页面」。导出格式旁会显示总页数、当前页码或 ZIP 内的图片数量。取消导出会保留当前编辑。

| 导出格式 | 下载内容 |
| --- | --- |
| PDF · 全部页面 | 按原页序生成一份 PDF |
| PDF · 当前页 | 只保存预览中的这一页，生成单页 PDF |
| PNG · 全部页面 | 每页一张 PNG，按 `p001`、`p002` 编号打包成 ZIP，单页也会打包 |
| PNG · 当前页 | 直接下载预览页的 PNG 图片 |

选择「脱敏并清理」时，所选范围内至少要有一个遮罩。**导出全部页面会保留未打码页面的原画面**，可以点击提示中的页码跳转复核。即使每页都有遮罩，也请检查是否漏掉敏感内容。

### 怎样核对两份合同？

**多页合同一次比完。** 如果修订稿在中间插入了一页，同一条款可能从第 2 页移到第 3 页。点击差异时，两边会各自定位到原文所在页。

1. 左侧放原稿，右侧放修订稿。文字模式按全文比较，默认忽略空白和换行。需要核对空格时可取消勾选。选择一处差异，两侧会分别跳到对应页。
2. PDF 优先使用文字层，无文字页和图片自动运行本地 OCR。图文混排、文字层不完整时，选「整份 OCR」复核。复杂表格、低清扫描或大段重写可能导致误识、错序或整段标记。
3. 点击「金额」「日期与期限」「百分比」或「否定词」，再选择差异类型和复核状态。例如选「金额」＋「修改」＋「待复核」，只看还没核过的改价。点击条目旁的圆圈记录进度。标签根据本地规则生成，同一处可以命中多个标签，也可能漏标。请同时检查「其他」。
4. 切到「画面差异」，自动按相同页码逐页检查签章、手写和版面。点击结果定位变化页，也能看到仅一侧有的页码。若中途插页或删页，请手动对齐左右页码。粉色表示当前两页的像素变化，扫描偏移、缩放和压缩也可能影响结果。
5. 回到「文字差异」导出报告。**即使开启筛选，报告也会列出全部文字差异和复核状态**，不含画面对比结果。A4 PDF 用图像排版，适合打印和并排阅读。需要复制文字时选 TXT。

**未发现文字差异不能证明文件完全一致。** 请核对原件。复核标记仅本次对比有效，更换文件、更改文字识别设置、刷新或关闭前请先导出。报告含原文片段，请妥善保管。

### 如何一次压缩多份 PDF？

1. 把多份 PDF 拖进「图片与 PDF 压缩」。默认选中 **分别压缩**，每份文件独立保留修改后的页序、旋转和删页结果。若要按当前页序生成一份 PDF，选择 **合并压缩**。
2. 设定每份 PDF 的大小上限，核对导出数量。无法读取的文件会有提示，已删光页面的文件会跳过。若某份 PDF 压缩后仍超限，界面会指出文件名、序号和超出的字节数，整批暂停导出。调高上限或拆分后可重试。
3. 点击 **导出 ZIP**。同名文件自动编号，例如 `合同.pdf` 和 `合同 (2).pdf`。特殊字符和过长的文件名会做兼容处理。请解压到新文件夹，避免覆盖原件。

只剩一份有效文件时，会直接下载 PDF。「PDF 合并与拆分」仍默认合并。

**合同上有仅在打印时显示的印章或批注？** 普通压缩会把页面转为图片，这些内容会丢失。开启「指定大小」时，只有转成图片的页面有此风险。下载前，LocalDoc 会列出检测到这类内容或无法核实的页面。选择「返回」可取消整次下载，不会写入历史记录。需要保留印章时，请使用未压缩的原件。

### 限制像素，还是限制文件大小？

**限制像素**　手动调整画质时，选择 JPG 或 WebP，再设置「长边上限」。例如选 1280 px，3000 × 1500 的图片会缩到 1280 × 640，640 × 480 的图片保持原尺寸。超过长边限制时即使原图文件更小，也会导出缩小后的图片。PNG 和「指定大小」模式不使用长边上限。

**限制文件大小**　例如上限为 1 MB（1,048,576 字节），压缩后是 1,048,577 字节。即使两者都显示为 1 MB，PDF 提示也会写明「超出 1 字节」。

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

**文字左右颠倒的扫描件**　点击缩略图下方的「水平翻转」，按当前看到的方向翻转这一页。再点一次或撤销即可恢复。直接导出时保留原图分辨率和文字层，文字层会随页面一起翻转。链接、批注和表单不会跟着翻转，遇到这类页面，导出前会列出来供你确认，可选择把该页转为图片。仅在打印时显示的批注不会出现在图片中。

**横排日语 OCR**　先按[常见问题](./docs/FAQ.md#zh)下载指定的 `jpn.traineddata`（`tessdata_fast 88169441`）或准备其 gzip 副本。在「OCR 文字提取」中打开文件，等首次扫描结束或点「停止识别」，再点「选择日语模型」。模型只对当前文件生效，关闭或更换文件后恢复内置中英文。日语识别不改变界面语言、脱敏或合同对比的设置。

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

- **处理过程**　应用读取本地文件，在浏览器内执行 PDF 渲染、OCR、重编码和打包。识别引擎与中英文模型随应用提供，可选日语模型从本机读取，处理文件无需云端 API。可以查看 [资源准备脚本](./scripts/assets.mjs)与[本机静态服务](./scripts/serve.mjs)。
- **离线使用**　便携版内置离线资源，直接从文件打开。生产版在回环地址或 HTTPS 上会尝试缓存应用静态资源，缓存完成后可断网刷新。浏览器可能清理缓存，开发模式不注册离线缓存。
- **历史记录**　默认在当前浏览器的 IndexedDB 保存工具、时间、输入输出字节数及文件名。从 v1.6.1 起，「智能打码脱敏」新增的历史记录始终以编号代替原名，包括关闭匿名命名时。旧记录和其他工具的记录可能含原文件名。历史不写入原文件或 OCR 全文。偏好保存在 localStorage。共享设备上，建议先关闭记录并清空已有历史。关闭记录不会自动删除旧记录。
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

第一次参与开源？从[新手任务](https://github.com/liuguowei4/LocalDoc/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22)选一个感兴趣的问题，留言说说你的思路。[中文贡献指南](./CONTRIBUTING.md#zh)介绍了如何改文档、翻译界面、验证示例或提交第一个 PR。

[报告问题](https://github.com/liuguowei4/LocalDoc/issues/new?template=bug.yml) · [提出建议](https://github.com/liuguowei4/LocalDoc/issues/new?template=feature.yml) · [需要帮助](https://github.com/liuguowei4/LocalDoc/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22help%20wanted%22)

前端使用 Vite、React、TypeScript、Tailwind CSS、shadcn/ui 和 Lucide。PDF 处理使用 pdf-lib 与 PDF.js，图片使用 Canvas，OCR 使用 Tesseract.js。入口位于 [src/features](./src/features)，后台处理代码位于 [src/workers](./src/workers)。

```sh
npm test
npm run build
npm run test:e2e
```

Windows 默认使用已安装的 Chrome。其他平台请先运行 `npx playwright install chromium` 安装测试浏览器。Playwright 需要本机端口 24197 和 24198。测试覆盖 [22 张图片的 ZIP 与像素检查](./tests/images.spec.ts)、[PDF 排序与拆分](./tests/pdf.spec.ts)、[脱敏导出的文字层](./tests/redact.spec.ts)及[断网重载](./tests/offline.spec.ts)。

如果 LocalDoc 帮你处理了第一份文档，欢迎点个 **Star**。反馈问题时请使用内置示例或虚构数据。请勿上传真实合同、证件或客户资料。

<a id="community"></a>
## 贡献者 · Contributors

**v1.7.1 · 特别感谢 / Special thanks**

感谢 **[@Claniel](https://github.com/Claniel)** 在 [#24](https://github.com/liuguowei4/LocalDoc/pull/24) 中加入 IBAN 脱敏，用公开发票验证识别效果，并在两轮审查后补齐卡号、身份证号和手机号码分类的回归测试。

Thank you, **@Claniel**, for adding IBAN redaction, testing with public invoices and working through two rounds of review. Your tests now cover card and ID suffixes as well as phone numbers after labels like `PHONE NO`.

<details>
<summary>v1.7.0 · 特别感谢 / Special thanks</summary>

感谢三位贡献者带来的四份改进。Thank you to the three contributors behind these four pull requests!

| 贡献者 · Contributor | 贡献 · Contribution |
| --- | --- |
| [@nabeelbaghoor](https://github.com/nabeelbaghoor) | [#20](https://github.com/liuguowei4/LocalDoc/pull/20) 逐页水平翻转、空白页修复和批注确认 · Per-page flipping, blank-page fixes and annotation review |
| [@TheCryGirl](https://github.com/TheCryGirl) | [#21](https://github.com/liuguowei4/LocalDoc/pull/21) 本地日语模型导入 · Optional Japanese OCR · [#23](https://github.com/liuguowei4/LocalDoc/pull/23) [日语界面译稿 · Japanese glossary](./docs/i18n/ja.md) |
| [@Claniel](https://github.com/Claniel) | [#22](https://github.com/liuguowei4/LocalDoc/pull/22) 欧洲格式金额识别，修复重叠规则漏遮数字 · Euro redaction and full coverage of overlapping amounts |

</details>

<details>
<summary>v1.6.3 · 特别感谢 / Special thanks</summary>

感谢 **Yash Parmar** 在 LinkedIn 上报告[卢比金额遮盖不完整的问题](https://github.com/liuguowei4/LocalDoc/issues/17)。你提供的两个示例让我们能复现问题，并核对导出的 PDF。也感谢以下三位首次为 LocalDoc 提交改进的贡献者。

Thank you, **Yash Parmar**, for reporting [#17](https://github.com/liuguowei4/LocalDoc/issues/17) on LinkedIn. We used both examples to reproduce the bug and check the exported PDF. Welcome to our three new contributors!

- [@therajchhetri](https://github.com/therajchhetri) · [#18](https://github.com/liuguowei4/LocalDoc/pull/18) 修复印度卢比金额的完整匹配，补充回归测试。Fixed rupee matching and added regression tests for both Indian and three-digit grouping.
- [@kritagyagour19](https://github.com/kritagyagour19) · [#16](https://github.com/liuguowei4/LocalDoc/pull/16) 为多页 OCR 加入实时字符统计。Added running totals for multi-page text extraction.
- [@Elsa-is-My-Muse](https://github.com/Elsa-is-My-Muse) · [#19](https://github.com/liuguowei4/LocalDoc/pull/19) 编写中英文便携版常见问题。Wrote the bilingual [portable edition FAQ](./docs/FAQ.md#english).

</details>

<details>
<summary>v1.6.2 · 社区贡献版 / Community Release</summary>

感谢四位贡献者的五个 PR，以及帮忙复现问题、检查翻译和测试离线版的每一位朋友。

Thank you to the four contributors behind these five pull requests and to everyone who reproduced bugs, reviewed translations or tested the offline app.

| 贡献者 · Contributor | 改进 · Contribution |
| --- | --- |
| [@monlex13](https://github.com/monlex13) | [#1](https://github.com/liuguowei4/LocalDoc/pull/1) 首个社区 PR，修复文件大小的单位进位 · Our first community PR fixed file size rounding across units |
| [@nabeelbaghoor](https://github.com/nabeelbaghoor) | [#12](https://github.com/liuguowei4/LocalDoc/pull/12) 历史统计 CSV · Filename-free CSV export · [#14](https://github.com/liuguowei4/LocalDoc/pull/14) 图片长边上限 · Max long edge for JPG and WebP |
| [@Ankitkumar1141](https://github.com/Ankitkumar1141) | [#13](https://github.com/liuguowei4/LocalDoc/pull/13) 精确显示 PDF 超出的字节数 · Exact PDF overage in bytes |
| [@chiragdhunna](https://github.com/chiragdhunna) | [#15](https://github.com/liuguowei4/LocalDoc/pull/15) 一键重置历史筛选 · Reset both History filters |

</details>

<!-- contributors:start -->
<p>
  <a href="https://github.com/liuguowei4"><img src="https://avatars.githubusercontent.com/u/36540865?s=96" width="48" height="48" alt="@liuguowei4" title="@liuguowei4" /></a>
  <a href="https://github.com/nabeelbaghoor"><img src="https://avatars.githubusercontent.com/u/60441195?s=96" width="48" height="48" alt="@nabeelbaghoor" title="@nabeelbaghoor" /></a>
  <a href="https://github.com/Claniel"><img src="https://avatars.githubusercontent.com/u/63687337?s=96" width="48" height="48" alt="@Claniel" title="@Claniel" /></a>
  <a href="https://github.com/therajchhetri"><img src="https://avatars.githubusercontent.com/u/72314190?s=96" width="48" height="48" alt="@therajchhetri" title="@therajchhetri" /></a>
  <a href="https://github.com/chiragdhunna"><img src="https://avatars.githubusercontent.com/u/76210441?s=96" width="48" height="48" alt="@chiragdhunna" title="@chiragdhunna" /></a>
  <a href="https://github.com/monlex13"><img src="https://avatars.githubusercontent.com/u/136154954?s=96" width="48" height="48" alt="@monlex13" title="@monlex13" /></a>
  <a href="https://github.com/Elsa-is-My-Muse"><img src="https://avatars.githubusercontent.com/u/168414969?s=96" width="48" height="48" alt="@Elsa-is-My-Muse" title="@Elsa-is-My-Muse" /></a>
  <a href="https://github.com/Ankitkumar1141"><img src="https://avatars.githubusercontent.com/u/194701951?s=96" width="48" height="48" alt="@Ankitkumar1141" title="@Ankitkumar1141" /></a>
  <a href="https://github.com/TheCryGirl"><img src="https://avatars.githubusercontent.com/u/247032709?s=96" width="48" height="48" alt="@TheCryGirl" title="@TheCryGirl" /></a>
  <a href="https://github.com/kritagyagour19"><img src="https://avatars.githubusercontent.com/u/327305836?s=96" width="48" height="48" alt="@kritagyagour19" title="@kritagyagour19" /></a>
</p>
<!-- contributors:end -->

[GitHub 贡献者名单](https://github.com/liuguowei4/LocalDoc/graphs/contributors)每天同步到这里。These portraits are refreshed daily from GitHub’s contributor list.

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
- [x] 合同重点筛选、逐条复核、整份画面检查和双栏 PDF 报告。
- [x] 水印与脱敏统一支持单页和整份 PDF、单张 PNG 和按页编号的 PNG 压缩包。
- [x] 智能打码脱敏按文件数量自动调整布局，支持隐私检查、元数据清理、批量导出与匿名报告。
- [x] 图片长边上限、PDF 超限字节提示、历史记录筛选重置与不含文件名的 CSV 导出。
- [x] PDF 水平翻转、压缩时的仅打印内容提示、欧元金额脱敏和可选的日语 OCR。
- [x] 国际银行账号（IBAN）完整打码，支持小写、混合大小写，以及按上下文区分挪威账号和中国大陆手机号。
- [ ] 校对[日语译稿](./docs/i18n/ja.md)，探索更多可选的本地 OCR 模型。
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

**Seven tools in one offline HTML file.** Check PDFs and photos for private details, remove metadata and redact files in batches. Compare multi-page contracts character by character, merge and split PDFs, convert between PDFs and images, compress to a size limit, extract text and add watermarks. The interface and built-in OCR support English and Simplified Chinese. Japanese OCR is available as an optional local model.

**[New in v1.7.2](https://github.com/liuguowei4/LocalDoc/releases/tag/v1.7.2)**　Smart Redaction recognizes lowercase and mixed-case IBANs. It can also distinguish `NO86` on a bank account from `PHONE NO 86` on a contact list. [See examples](#checking-attachments-before-sharing).

### [Download the portable ZIP](https://github.com/liuguowei4/LocalDoc/releases/latest/download/LocalDoc-Portable.zip)

1. Download **LocalDoc-Portable.zip** from the [latest release](https://github.com/liuguowei4/LocalDoc/releases/latest). GitHub’s source archives are for developers.
2. Extract the ZIP and double-click **`LocalDoc.html`**. Use a recent desktop version of Chrome or Edge. The app, PDF engine and English and Chinese OCR models are bundled, so the very first run can be offline.
3. Open a tool from Home and select **Try sample**. The app follows your browser language initially. Switch between English and Chinese at the top right without losing edits.

Picked the wrong ZIP, the HTML opened in a text editor, or unsure how to save before reloading or review OCR misses? See the [portable edition FAQ](./docs/FAQ.md#english).

**Try Smart Redaction → Batch sample.** Wait for all three files, then select the invoice to see its author and title flags. Check the amount on page 1 and the email address on page 2. Select **Export ZIP**, confirm the scope and match the numbered copies to the TXT report.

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
| Image & PDF Compare | Open two PDFs or images in any combination. Jump to a change on both sides. Filter and review edits, scan all pages for visual changes and export an A4 PDF or TXT report. |
| PDF Merge & Split | Drag thumbnails to reorder pages. Rotate, flip horizontally or remove individual pages. Split `1-3,4+6` into two documents in a ZIP. When flipping, check the export prompt for links, comments and forms that will stay in their original positions. |
| Image & PDF Converter | **Images to PDF** lets you reorder and rotate photos, choose page size, margins and JPEG quality. Transparent areas become white. **PDF to Images** takes one PDF at a time. Choose pages and export PNG or JPG at 72, 108 or 144 dpi, individually or in a ZIP. |
| Image & PDF Compressor | **Image compression** supports batch conversion between JPG, PNG and WebP, a comparison slider and ZIP downloads. When you set the quality yourself, JPG and WebP can also be limited to a long edge of 1280, 1920 or 2560 px. **PDF compression** sets a size limit per output PDF. It tries to retain text first, then rasterizes if needed. If any PDF still exceeds its limit, the export stops. |
| Extract Text (OCR) | Use built-in English and Chinese OCR or import a Japanese model. Review each page, edit text and see the character count for this page and all processed pages. Copy or export UTF-8 TXT. PDFs use existing text when available. Choose OCR all pages for mixed content. |
| Image & PDF Watermark | Repeat a purpose and optional date on a PDF or image. Adjust color, opacity, angle, size and spacing. The date is a visible label only. |
| Smart Redaction | Detect mainland Chinese mobile numbers, 18-character IDs, email addresses, payment card numbers, IBANs and monetary amounts. Review suggested boxes, draw missing ones and choose black, mosaic or Gaussian blur. |

### Checking attachments before sharing

**Smart Redaction** accepts PDFs, JPGs, PNGs and WebPs together. Both `#redact` and the older `#privacy` bookmark open the same workspace. Choose **Try sample** for one agreement or **Batch sample** for three files.

**Check international bank account numbers (IBANs).** Select **Bank card number** to cover an IBAN such as `DE89 3704 0044 0532 0130 00` with one mask. Compact, spaced and hyphenated formats are supported. To keep the account visible, clear **Bank card number** and leave **Mobile number (CN)** selected.

**Letter case and context.** Smart Redaction recognizes lowercase and mixed-case IBANs such as `de89370400440532013000` and `gB29 nWbK 6016 1331 9268 19`. An unlabeled `NO86 1503 1234 567` counts as a bank account. In `PHONE NO 86 …`, the Chinese phone number stays under **Mobile number (CN)**.

LocalDoc uses format and context without verifying check digits. A space between `NO` and `86` can make an unlabeled account look like a phone number. After filtering, check the country code and last characters and draw a mask over anything missed.

**Check amounts.** Review masks for `1.234,56 €`, `€ 1.234,56`, `1 234,56 EUR` and `₹12,34,567.00` through the last digit. OCR can miss digits or insert spaces. A list like `10,12` may also match. Add or remove masks as needed before sharing.

**Japanese OCR.** Save the horizontal Japanese model from the [FAQ](./docs/FAQ.md#english) separately. In **Extract Text (OCR)**, finish or stop the first scan and select **Choose Japanese model**. Use `jpn.traineddata` from `tessdata_fast 88169441` or a gzip copy. The choice lasts for the current file only. Smart Redaction and contract comparison keep using the built-in models.

- **One file** gets a wider preview. Choose **Add more** to keep your edits. Export any changes you want to keep before using **Replace file**. Save the current page or all pages as PDF or PNG.
- **Two or more files** reveal the review queue and progress totals. Pause, resume, retry or remove files as needed. Returning to one file keeps its page, masks and undo history. Batch export includes every page of each selected file. PDFs stay PDFs and images become PNGs. Multiple copies download in a ZIP. A single copy downloads directly.

1. Check sensitive text and metadata. PDF checks include author, title, XMP, annotations, attachments and forms. Photo checks include common EXIF, GPS and device fields. Flags show categories only. Some fields may go undetected.
2. Review each page, adjust categories, draw missing masks or remove false positives. **OCR all pages** replaces automatic matches and keeps manual masks. Mark each file as reviewed. Changing mask settings clears review marks.
3. Batch export temporarily ignores the single-file **Current page** setting. **Redact & clean** skips files with no masks. Unmasked pages within selected files stay visible. **Metadata only** leaves all visible content exposed, including visible annotations.
4. Both options flatten PDF copies, removing selectable text, links, interactive forms and digital signatures. Originals stay unchanged. Copies use numbered filenames by default. The TXT report covers all pages even when you export just one. It lists categories, counts and review status without original filenames, source text or metadata values. Check exported copies before sharing.

### Other export options

**Watermark and single-file redaction exports.** Both tools default to **PDF · All pages**. Save the current page as a PDF or PNG, or choose **PNG · All pages** for a ZIP with one numbered PNG per page, even for a single image. Cancelling an export keeps your edits.

**Batch PDF compression** defaults to **Separate PDFs**. Each document keeps its own edits, including page order, rotations and deletions. Check the output count before exporting. LocalDoc flags unreadable files and skips documents with no pages left. If a PDF exceeds the limit, the batch stops and shows the filename, its position and the exact overage in bytes. Raise the limit or split the document and retry.

Only one PDF left? It downloads directly. ZIP entries use the original names where possible, with numbers added for duplicates. Extract to a new folder to avoid overwriting originals. **PDF Merge & Split** still merges by default.

**Print-only stamps and annotations.** Standard compression turns pages into images, which removes content visible only in print. With **Target size** on, this applies only to pages converted to images. Before downloading, LocalDoc lists affected pages and any it could not verify. Choose **Back** to cancel the entire download without creating a history entry. Use the uncompressed original if you need to keep the stamps.

**Image dimensions.** With **Target size** off, choose JPG or WebP and set **Max long edge**. At 1280 px, a 3000 × 1500 image becomes 1280 × 640. Smaller images keep their dimensions. Images above the cap are resized even when the original file is smaller in bytes. The setting does not apply to PNG or **Target size** mode.

### Reviewing a contract

1. **Text changes** compares the full text and ignores whitespace by default. Scans use local OCR. Try **OCR all pages** for mixed content. Check both originals for OCR or reading-order errors.
2. Choose a category such as **Amount**, then select **Changed** and **Pending** to check outstanding price edits. Click the circle beside an edit to mark it as reviewed. A change can have several rule-based labels or none. Include **Other** in your review.
3. **Visual changes** scans the documents by page number and lists changed or unpaired pages. Check signatures, handwriting and layout. Match pages manually after insertions or deletions. Scaling and scan alignment can affect the highlights.
4. Return to **Text changes** for a printable side-by-side PDF with image-based pages or a TXT file for copying. Both include all text changes, excerpts and review marks regardless of filters. Visual differences are excluded. Store the reports carefully.

Review marks last for the current comparison only. Export before changing files or recognition settings, reloading or closing the page. Matching extracted text alone cannot establish that two documents are identical.

In **History**, search and delete local entries or disable future logging in **Settings**. **Reset filters** clears the search and tool selection while preserving all entries, their order and totals. **Export CSV** writes one row per visible task in the current order, with UTC time, tool ID, file count and input, output and saved bytes. It omits filenames and search terms and adds no history entry.

Browser storage contains filenames, tool names, timestamps and byte counts. Starting with v1.6.1, new Smart Redaction entries always use numbers, even if you keep original names in exports. Older records and other tools may contain original filenames. History excludes the original files and OCR text.

Drop files on Home to see compatible tools, or use **Ctrl / ⌘ + K** to search. Size limits apply per image or PDF before ZIP packaging (1 KB = 1,024 bytes). JPG and WebP may be resized. PNG preserves dimensions, and oversized images are excluded. Review image quality before sharing.

**Check every page before sharing.** A watermark does not conceal private information. Detection can miss sensitive fields. All three redaction styles overwrite the selected pixels before adding any texture. With one file, **Redact & clean** requires at least one mask in the selected range. When exporting all pages, pages without masks remain visible. Use the page link in the warning to review them.

All processing assets ship with the application. The local server works without internet access once dependencies are installed. Production builds also cache static assets for offline reloads on localhost or HTTPS when browser storage permits. Refreshing discards unsaved edits.

### Build and contribute

Pick a [good first issue](https://github.com/liuguowei4/LocalDoc/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22) and share your plan in a comment. The [contribution guide](./CONTRIBUTING.md#english) walks through your first pull request, from testing a sample to changing a translation or fixing a bug. Posts in English or Chinese are welcome.

[Report a bug](https://github.com/liuguowei4/LocalDoc/issues/new?template=bug.yml) · [Suggest a feature](https://github.com/liuguowei4/LocalDoc/issues/new?template=feature.yml) · [Help wanted](https://github.com/liuguowei4/LocalDoc/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22help%20wanted%22) · [Contributors](#community)

Run `npm test` for unit tests. After `npm run build`, run `npm run test:e2e` with Chrome on Windows or Playwright Chromium elsewhere. Use `npm run release` to build the portable, web and source ZIPs with SHA-256 checksums. Run `npm run test:portable` to test the portable ZIP offline. [Preview instructions](./docs/RECORDING.md#english) explain how to record or regenerate the GIF.

The [Tauri v2 scaffold](./src-tauri/) is included. Native Windows and macOS releases, more OCR languages and additional image formats are planned. For bug reports, use synthetic documents and include your browser version and steps to reproduce.

### Manual browser checks

Set `TB_KEY` and `TB_SECRET` in [Actions secrets](https://github.com/liuguowei4/LocalDoc/settings/secrets/actions). Open [TestingBot smoke tests](https://github.com/liuguowei4/LocalDoc/actions/workflows/testingbot.yml), click **Run workflow** and select `main`. The default `macos` runs WebKit, Chrome and Firefox on macOS Tahoe. Choose one Mac browser to rerun it, or choose `windows` for Chrome and Firefox on Windows 11.

The [test](./tests/locale.spec.ts) opens the built-in PDF, checks page ranges and verifies that switching languages preserves edits and reloading preserves the language. Open source test runs and builds are public. Use only sample data. This workflow runs independently of releases. Testing desktop Safari itself or the native macOS app requires a separate check.

[MIT License](./LICENSE) © 2026 LocalDoc contributors. Keep the copyright and permission notices when redistributing the software.

### Sponsors and supporters

Thanks to [TestingBot](https://testingbot.com/open-source?utm_source=oss-project&utm_medium=mention) for giving LocalDoc free access to cross-browser testing through its open source program.
