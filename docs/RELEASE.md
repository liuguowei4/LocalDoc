# LocalDoc v1.7.2 · 智能脱敏增强版 / Enhanced Smart Redaction

## [下载离线便携版 · Download LocalDoc-Portable.zip](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.2/LocalDoc-Portable.zip)

解压 ZIP，用新版桌面 Chrome 或 Edge 打开 **`LocalDoc.html`**。无需安装，首次打开即可离线使用。升级前请先导出未保存的结果。更换文件夹后，浏览器可能无法显示旧历史。

Extract the ZIP and open **`LocalDoc.html`** in a recent desktop version of Chrome or Edge. It works offline from the first launch. Save your work before upgrading. Moving the file to another folder may hide previous history.

[SHA-256 校验文件 · Checksum](https://github.com/liuguowei4/LocalDoc/releases/download/v1.7.2/LocalDoc-Portable.zip.sha256) · [中文常见问题](https://github.com/liuguowei4/LocalDoc/blob/v1.7.2/docs/FAQ.md#zh) · [English FAQ](https://github.com/liuguowei4/LocalDoc/blob/v1.7.2/docs/FAQ.md#english) · [反馈 · Issues](https://github.com/liuguowei4/LocalDoc/issues)

## 本次更新

发票上既有收款账号，也有联系人电话。现在，即使账号用了小写字母或省略了 `IBAN` 标签，「智能打码脱敏」也能更好地区分两者。

- **国际银行账号支持大小写混排。** `de89370400440532013000`、`gB29 nWbK 6016 1331 9268 19` 等格式会归入「银行卡号」，遮罩从国家代码覆盖到最后一位。
- **区分挪威账号和中国大陆手机号。** 未标注的 `NO86 1503 1234 567` 按银行账号处理。遇到 `PHONE NO 86 …` 这样的电话标签，即使 OCR 在数字间多加了空格，程序也能更好地识别完整的手机号。

**只想隐藏联系电话？** 勾选「手机号码」，取消「银行卡号」。导出后逐页确认电话已遮住、收款信息仍可见。程序根据格式和上下文分类，不验证 IBAN 校验位。标签不清或 OCR 漏字时，请手动补框或移除误选。

## What's new

An invoice can show both a payment account and a contact number. Smart Redaction now distinguishes them more reliably, even when the account uses lowercase letters or has no `IBAN` label.

- **Lowercase and mixed-case IBANs.** Examples like `de89370400440532013000` and `gB29 nWbK 6016 1331 9268 19` fall under **Bank card number**. The mask covers the country code through the last digit.
- **Norwegian accounts and Chinese mobile numbers.** LocalDoc treats an unlabeled `NO86 1503 1234 567` as a bank account. Phone labels such as `PHONE NO` help it recognize a Chinese mobile number starting with `86`, even when OCR inserts extra spaces.

**Sharing payment details while hiding a phone number?** Keep **Mobile number (CN)** selected and clear **Bank card number**. Check each exported page to make sure the phone is hidden and the account is visible. LocalDoc uses format and context without verifying IBAN check digits. Unclear labels or OCR errors can cause mistakes. Draw missing masks or remove incorrect ones before sharing.

## 致谢 · Thanks

感谢 [@Claniel](https://github.com/Claniel) 在 v1.7.1 中通过 [#24](https://github.com/liuguowei4/LocalDoc/pull/24) 加入 IBAN 脱敏，为这次改进打下基础。

Thank you, **@Claniel**, for introducing IBAN redaction in v1.7.1. This release builds on your work.
