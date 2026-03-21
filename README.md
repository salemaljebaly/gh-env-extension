# EnvSeeder — GitHub Secrets Uploader

A Chrome extension that bulk-uploads your `.env` file to GitHub Actions Secrets in one click. No CLI, no API token, no setup.

---

## How it works

The extension runs entirely in your browser using your existing GitHub session. It reads your `.env` file, shows a preview with masked values, then automates the "New secret" form on GitHub — one secret at a time.

---

## Usage

1. Go to your repository on GitHub
2. Navigate to **Settings → Secrets and variables → Actions**
3. Click the **📤 Bulk Upload .env** button (bottom-right corner of the page)
4. Drop your `.env` file or paste the contents into the text area
5. Review the preview — values are masked for safety
6. Click **Upload All**

The extension will fill and submit each secret automatically. When done, a summary banner shows how many were added, skipped (already existed), or failed.

---

## .env file format

Standard `.env` format is supported:

```env
# Comments are ignored
DATABASE_URL=postgres://localhost:5432/mydb
API_KEY="my-secret-key"
JWT_SECRET='another-secret'

# Multiline values
PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----
MIIEowIBAAKCAQEA...
-----END RSA PRIVATE KEY-----"
```

- Keys are automatically converted to `UPPERCASE`
- Keys starting with `GITHUB_` are skipped (reserved by GitHub)
- Secrets that already exist on GitHub are skipped (not overwritten)

---

## Install from source

### Requirements

- [Node.js](https://nodejs.org) 18+
- [pnpm](https://pnpm.io) — `npm install -g pnpm`
- Google Chrome

### Steps

```bash
# 1. Clone the repo
git clone https://github.com/salemaljebaly/gh-env-extension
cd gh-env-extension

# 2. Install dependencies
pnpm install

# 3. Generate icons
pnpm icons

# 4. Build the extension
pnpm build
```

The compiled extension will be in the `dist/` folder.

### Load in Chrome

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** (toggle in the top-right corner)
3. Click **Load unpacked**
4. Select the `dist/` folder

The EnvSeeder icon will appear in your Chrome toolbar.

---

## Publish to Chrome Web Store

1. Run `pnpm build` to produce the `dist/` folder
2. Zip the contents of `dist/`:
   ```bash
   cd dist && zip -r ../envseeder.zip . && cd ..
   ```
3. Go to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
4. Click **New item** → upload `envseeder.zip`
5. Fill in the store listing (name, description, screenshots)
6. Submit for review

---

## Development

```bash
# Rebuild only the content script (fastest during development)
pnpm build:content

# Rebuild only the popup
pnpm build:popup

# Rebuild everything
pnpm build

# Regenerate icons
pnpm icons
```

After any rebuild, go to `chrome://extensions` and click **Reload** on the EnvSeeder card, then refresh the GitHub page.

---

## Security

- Runs entirely offline — no data is sent to any external server
- Uses your existing GitHub browser session (no API tokens required)
- Secret values are masked in the preview UI
- Source code is fully auditable
