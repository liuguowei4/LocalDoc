# LocalDoc v1.7.1 · 国际银行账号脱敏 / IBAN redaction

## [下载离线便携版 · Download LocalDoc-Portable.zip](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.1/LocalDoc-Portable.zip)

解压 ZIP，用新版桌面 Chrome 或 Edge 打开 **`LocalDoc.html`**。无需安装，首次打开即可离线使用。升级前请先导出未保存的结果。更换文件夹后，浏览器可能无法显示旧历史。

Extract the ZIP and open **`LocalDoc.html`** in a recent desktop version of Chrome or Edge. It works offline from the first launch. Save your work before upgrading. Moving the file to another folder may hide previous history.

[SHA-256 校验文件 · Checksum](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.1/LocalDoc-Portable.zip.sha256) · [中文常见问题](https://github.com/liuguowei4/LocalDoc/blob/v1.7.1/docs/FAQ.md#zh) · [English FAQ](https://github.com/liuguowei4/LocalDoc/blob/v1.7.1/docs/FAQ.md#english) · [反馈 · Issues](https://github.com/liuguowei4/LocalDoc/issues)

## 本次更新

- **分享发票前，遮住完整的国际银行账号（IBAN）。** 在「智能打码脱敏」中打开 PDF 或图片，保留「银行卡号」勾选。像 `DE89 3704 0044 0532 0130 00` 这样的账号会生成一个遮罩，从国家代码一直盖到最后一位。连写、空格分组和连字符分组均可识别。
- **按类别选择要遮住的号码。** 例如，你可以保留发票上的收款账号，只遮住联系电话。勾选「手机号码」、取消「银行卡号」后，`PHONE NO 86 …` 和 `MOBILE NO 86-…` 后的中国大陆手机号仍会打码。编号与账号格式重叠时，也会保留识别出的完整卡号和身份证号，包括末尾的 `X`。

**分享前请逐页复核导出件。** IBAN 识别按大写字母和数字的格式匹配，不核验校验位。含小写字母的账号可能漏检。没有 `IBAN` 标注时，部分以 `NO86` 开头的挪威账号可能被归入「手机号码」。更改筛选后，请检查国家代码和末尾字符是否都已遮住，必要时手动补框。

## What's new

- **Mask a full international bank account number (IBAN) before sharing an invoice.** Open a PDF or image in **Smart Redaction** and keep **Bank card number** selected. An IBAN such as `DE89 3704 0044 0532 0130 00` gets one mask from the country code through the last digit. Compact, spaced and hyphenated formats are supported.
- **Choose which details to share.** To keep payment instructions visible while hiding a contact number, select **Mobile number (CN)** and clear **Bank card number**. Chinese mobile numbers after labels like `PHONE NO 86 …` and `MOBILE NO 86-…` stay masked. When a label resembles an IBAN prefix, the mask still covers the full detected card or Chinese national ID number, including a final `X`.

**Review each exported page before sharing.** LocalDoc matches IBAN formats using uppercase letters and digits without verifying check digits. It can miss lowercase IBANs. Without an `IBAN` label, some Norwegian accounts beginning with `NO86` can fall under **Mobile number (CN)**. After changing filters, check both the country code and the last characters. Draw a manual mask if needed.

## 特别感谢 · Special thanks

**[@Claniel](https://github.com/Claniel) · [#24](https://github.com/liuguowei4/LocalDoc/pull/24)**

感谢你为 LocalDoc 加入 IBAN 脱敏，用公开发票验证识别效果，还耐心跟进了两轮审查。第一轮你补齐了卡号和身份证号末尾的遮罩，第二轮又让手机号在单独筛选时保留正确分类。谢谢你把这些复现样例都写进了回归测试！

Thank you, **@Claniel**, for adding IBAN redaction, testing it on public invoices and working through two rounds of review. You made sure masks reach the end of card and ID numbers, then kept phone numbers in the right category when users filter masks. We especially appreciate the regression tests you added for those examples!
