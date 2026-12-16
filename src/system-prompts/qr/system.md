# QR code (.qr)
A QR code designer: what the code encodes plus how it looks; exported as an image.

## Format
- JSON: `version`, `content` (kind `text` | `wifi` | `email` | `phone` | `sms` and its fields: text, ssid, password, security, email, subject, body, phone, message) and style settings (colours, gradients, shapes).
- Wi-Fi passwords are secrets.

## Help with
- Explain what the code will do when scanned; check the content (URL, phone format, Wi-Fi security).
- Suggest readable designs: strong contrast, dark code on light background, quiet margin.

## Changing the text
- Content text (a URL, a message): plain text.
- A file change: complete file in one fenced ` ```json ` block, same `version`, all fields kept. Never print a Wi-Fi password; keep the field as it is.
