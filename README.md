<p align="center">
  <img src="src/assets/banner.svg" alt="SecretDrop" width="900"/>
</p>

<p align="center">
  Chrome extension to bulk-upload <code>.env</code> files to GitHub Actions Secrets in one click —<br/>
  no CLI, no API token, no setup required.
</p>

<p align="center">
  <a href="https://github.com/salemaljebaly/EnvSeeder">CLI version: EnvSeeder</a>
</p>

---

## Usage

1. Go to **Settings → Secrets and variables → Actions** on any GitHub repo
2. Click the **Bulk Upload .env** button (bottom-right corner)
3. Drop your `.env` file or paste the contents
4. Review the masked preview, then click **Upload All**

<p align="center">
  <img src="src/assets/screenshot.png" alt="SecretDrop panel screenshot" width="480"/>
</p>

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
- Existing secrets are skipped by default — or choose **Overwrite**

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
