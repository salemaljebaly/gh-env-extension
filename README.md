# EnvSeeder — GitHub Secrets Uploader

Chrome extension to bulk-upload `.env` files to GitHub Actions Secrets in one click — no CLI, no API token required.

> CLI version: [gh-secrets-uploader](https://github.com/salemaljebaly/gh-secrets-uploader)

---

## Usage

1. Go to **Settings → Secrets and variables → Actions** on any GitHub repo
2. Click the **Bulk Upload .env** button (bottom-right corner)
3. Drop your `.env` file or paste the contents
4. Review the masked preview, then click **Upload All**

---

## .env format

```env
DATABASE_URL=postgres://localhost/mydb
API_KEY="my-secret"
PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----
MIIEowIBAAKCAQEA...
-----END RSA PRIVATE KEY-----"
```

- Keys auto-converted to `UPPERCASE`
- `GITHUB_` keys are skipped (reserved by GitHub)
- Existing secrets are skipped (not overwritten)

---

## Install from source

```bash
git clone https://github.com/salemaljebaly/gh-env-extension
cd gh-env-extension
pnpm install
pnpm build
```

Load in Chrome: `chrome://extensions` → **Developer mode** → **Load unpacked** → select `dist/`

---

## Security

Runs entirely offline — no data leaves your browser.
