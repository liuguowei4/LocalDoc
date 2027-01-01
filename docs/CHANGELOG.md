# LocalDoc 更新日志 · Changelog

[已发布版本与下载 · Releases and downloads](https://github.com/liuguowei4/LocalDoc/releases)

## [v1.7.2 · 智能脱敏增强版 / Enhanced Smart Redaction](https://github.com/liuguowei4/LocalDoc/releases/tag/v1.7.2)

[下载离线便携版 · Portable ZIP](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.2/LocalDoc-Portable.zip) · [SHA-256](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.2/LocalDoc-Portable.zip.sha256) · [中文常见问题](https://github.com/liuguowei4/LocalDoc/blob/v1.7.2/docs/FAQ.md#zh) · [English FAQ](https://github.com/liuguowei4/LocalDoc/blob/v1.7.2/docs/FAQ.md#english)

### 本次改进 · What changed

- **大小写混排 · Mixed-case IBANs**　「智能打码脱敏」支持小写和大小写混排的 IBAN。识别 `gB29 nWbK 6016 1331 9268 19` 时，国家代码和银行代码也会被遮住。<br/>
  **Smart Redaction** recognizes lowercase and mixed-case IBANs. The mask includes the country and bank codes as well as the account digits.
- **账号与电话分类 · Account and phone filters**　程序结合标签和数字分组识别未标注的挪威账号。`NO86 1503 1234 567` 归入「银行卡号」，`PHONE NO 86 …` 后的中国大陆手机号归入「手机号码」。改进了 OCR 插入多余空格时的手机号识别。<br/>
  LocalDoc uses labels and digit grouping to distinguish an unlabeled Norwegian IBAN like `NO86 1503 1234 567` from a Chinese mobile number after `PHONE NO`. Phone labels also help when OCR inserts extra spaces.
- **导出复核 · Review after filtering**　识别不验证 IBAN 校验位。切换类别后，请逐页核对导出件，尤其留意标签不清或 OCR 漏字的号码。<br/>
  LocalDoc does not verify IBAN check digits. After changing filters, check each exported page, especially where labels are unclear or OCR may have missed characters.

## [v1.7.1 · 国际银行账号脱敏 / IBAN redaction](https://github.com/liuguowei4/LocalDoc/releases/tag/v1.7.1)

[下载离线便携版 · Portable ZIP](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.1/LocalDoc-Portable.zip) · [SHA-256](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.1/LocalDoc-Portable.zip.sha256) · [中文常见问题](https://github.com/liuguowei4/LocalDoc/blob/v1.7.1/docs/FAQ.md#zh) · [English FAQ](https://github.com/liuguowei4/LocalDoc/blob/v1.7.1/docs/FAQ.md#english)

### 本次改进 · What changed

- **国际银行账号 · IBANs**　「智能打码脱敏」将识别出的 IBAN 归入「银行卡号」，用一个遮罩覆盖国家代码和完整账号。支持连写、空格和连字符分组。<br/>
  **Smart Redaction** groups detected IBANs under **Bank card number**. One mask covers the country code and the full account number in compact, spaced or hyphenated formats.
- **按类别打码 · Category filters**　取消「银行卡号」后，`PHONE NO 86 …` 等标签后的中国大陆手机号仍由「手机号码」控制。标签与 IBAN 格式重叠时，保留卡号和身份证号的完整遮罩。<br/>
  **Mobile number (CN)** still controls phone numbers after labels like `PHONE NO 86 …` when **Bank card number** is off. Card and national ID masks retain the final characters when labels resemble IBAN prefixes.
- **复核提示 · Review before sharing**　IBAN 按大写格式匹配，不核验校验位。含小写字母的账号可能漏检，未标注 `IBAN` 的部分 `NO86` 账号可能归入「手机号码」。筛选后请逐页检查导出件，必要时手动补框。<br/>
  LocalDoc matches uppercase IBAN formats without verifying check digits. It may miss lowercase IBANs or classify some unlabeled `NO86` accounts as phones. After filtering, check each exported page and add masks where needed.

### 特别感谢 · Special thanks

感谢 **[@Claniel](https://github.com/Claniel)** 在 [#24](https://github.com/liuguowei4/LocalDoc/pull/24) 中贡献 IBAN 脱敏，使用公开发票测试，并在两轮审查中完善卡号和身份证号的遮罩范围、手机号分类和回归测试。

Thank you, **@Claniel**, for adding IBAN redaction, testing public invoices and following up on two rounds of review with fixes and regression tests for card and ID coverage and phone classification.

## [v1.7.0 · PDF 翻转、日语 OCR 与欧元脱敏 / PDF flipping, Japanese OCR & euro redaction](https://github.com/liuguowei4/LocalDoc/releases/tag/v1.7.0)

[下载离线便携版 · Portable ZIP](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.0/LocalDoc-Portable.zip) · [SHA-256](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.0/LocalDoc-Portable.zip.sha256) · [中文常见问题](./FAQ.md#zh) · [English FAQ](./FAQ.md#english)

### 本次改进 · What changed

- **逐页水平翻转 · Flip individual pages**　「PDF 合并与拆分」可按预览方向翻转扫描件，已旋转的页面也适用。修复两类翻转后导出空白的问题。链接、批注和表单会留在原位，导出前可逐页选择转为图片。<br/>
  Flip a scan as shown in the preview, even after rotating it. Two export cases that produced blank pages are fixed. Links, comments and forms stay in place unless you choose to convert the page to an image, which disables interactivity.
- **压缩时检查印章 · Print-only content warning**　维护者为普通压缩和指定大小压缩补充了下载前确认。只检查压缩时实际转为图片的页面，列出有风险或无法核实的页码。仅打印的印章和批注仍会丢失，如需保留请使用原件。<br/>
  The maintainer added a check for pages converted to images in standard and target-size compression. LocalDoc lists affected or unverified pages before download. Image conversion still removes print-only stamps and annotations. Keep the original if you need them.
- **可选日语 OCR · Optional Japanese OCR**　在「OCR 文字提取」中，可为当前文件选择横排日语模型 `jpn.traineddata`（`tessdata_fast 88169441`）或其 gzip 副本。模型需单独准备，关闭或更换文件后恢复内置中英文。<br/>
  In **Extract Text (OCR)**, select a local copy of the horizontal Japanese model `jpn.traineddata` from `tessdata_fast 88169441` or its gzip equivalent. Closing or replacing the file restores the built-in English and Chinese models.
- **欧元金额脱敏 · Euro redaction**　可识别 `1.234,56 €`、`€ 1.234,56` 等格式，修复金额规则重叠时遗漏数字的问题。扫描件和有歧义的数字列表仍需手动复核。<br/>
  Redaction covers formats such as `1.234,56 €` and `€ 1.234,56` and preserves the full amount when rules overlap. Check scans and ambiguous number lists manually.
- **[日语术语草稿 · Japanese glossary](./i18n/ja.md)**　新增七个工具和常用操作的日语译稿，供校对。界面仍为简体中文和英文。<br/>
  Japanese wording for all seven tools and common actions is ready for review. The interface remains in English and Simplified Chinese.

### 特别感谢 · Special thanks

感谢 **[@nabeelbaghoor](https://github.com/nabeelbaghoor)** 贡献 PDF 翻转与导出修复 [#20](https://github.com/liuguowei4/LocalDoc/pull/20)，**[@TheCryGirl](https://github.com/TheCryGirl)** 贡献本地日语模型导入 [#21](https://github.com/liuguowei4/LocalDoc/pull/21) 和术语草稿 [#23](https://github.com/liuguowei4/LocalDoc/pull/23)，**[@Claniel](https://github.com/Claniel)** 改进欧洲格式金额识别和重叠规则 [#22](https://github.com/liuguowei4/LocalDoc/pull/22)。

Thank you **@nabeelbaghoor** for PDF flipping and export fixes, **@TheCryGirl** for local Japanese OCR and the glossary, and **@Claniel** for euro redaction and overlapping amount fixes.

## [v1.6.3 · 卢比金额脱敏与多页 OCR / Rupee redaction & multi-page OCR](https://github.com/liuguowei4/LocalDoc/releases/tag/v1.6.3)

[下载离线便携版 · Portable ZIP](https://github.com/liuguowei4/LocalDoc/releases/download/v1.6.3/LocalDoc-Portable.zip) · [中文常见问题](./FAQ.md#zh) · [English FAQ](./FAQ.md#english)

### 特别感谢 · Special thanks

感谢 **Yash Parmar** 在 LinkedIn 上反馈印度卢比金额打码不完整的问题，并提供 `₹12,34,567.00` 和 `₹1,50,000` 两个示例。我们用这两个示例复现了[问题 #17](https://github.com/liuguowei4/LocalDoc/issues/17)，也用它们验证了导出的 PDF，确认两笔金额从卢比符号到最后一位数字都已遮住。

Thank you, **Yash Parmar**, for reporting incomplete rupee redactions on LinkedIn. Your examples, `₹12,34,567.00` and `₹1,50,000`, helped us reproduce [#17](https://github.com/liuguowei4/LocalDoc/issues/17) and verify that the exported PDF covers both amounts from the rupee sign to the last digit.

### 本次改进 · What changed

- **智能打码脱敏 · Smart Redaction**　[@therajchhetri](https://github.com/therajchhetri) 在 [#18](https://github.com/liuguowei4/LocalDoc/pull/18) 中修复了印度数字分组的金额识别。带小数和不带小数的卢比金额都能整笔框选，原有的三位分组仍然有效。<br/>
  Smart Redaction now matches the full rupee amount with Indian digit grouping, with or without decimals. Three-digit grouping still works.
- **多页文字提取 · Multi-page OCR**　[@kritagyagour19](https://github.com/kritagyagour19) 在 [#16](https://github.com/liuguowei4/LocalDoc/pull/16) 中加入了已处理页面的字符总数。扫描中途停止时也能看到已处理页数，编辑文字后总数随之更新。<br/>
  See the current page’s character count and the total across processed pages. The total updates as you edit, and a partial count shows how many pages finished if you stop the scan.
- **便携版常见问题 · Portable edition FAQ**　[@Elsa-is-My-Muse](https://github.com/Elsa-is-My-Muse) 在 [#19](https://github.com/liuguowei4/LocalDoc/pull/19) 中编写了[双语常见问题](./FAQ.md#zh)，介绍如何选对 ZIP、打开 HTML、刷新前保存结果，以及逐页复核 OCR 漏识别的内容。<br/>
  The [English FAQ](./FAQ.md#english) explains which ZIP to download, how to open the HTML file, when to export your work and how to check for missed OCR text.
