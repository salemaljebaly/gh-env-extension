# Contributing to SecretDrop

Thanks for your interest in contributing!

## Getting started

```bash
git clone https://github.com/salemaljebaly/gh-env-extension
cd gh-env-extension
pnpm install
pnpm build
```

Load the extension in Chrome: `chrome://extensions` → **Developer mode** → **Load unpacked** → select `dist/`

## Project structure

```
src/
├── background/      # Service worker (session storage proxy)
├── content/         # Injected scripts (injector, automator, github helpers)
├── lib/             # Shared utilities (env parser, masker, session, validator)
├── types/           # Shared TypeScript types
├── ui/popup/        # Extension popup (React + inline styles)
└── assets/          # Logo and screenshots
```

## Development workflow

```bash
pnpm build:content   # Rebuild content script only (fastest)
pnpm build:popup     # Rebuild popup only
pnpm build           # Rebuild everything
```

After any rebuild, click **Reload** on the SecretDrop card in `chrome://extensions`, then refresh the GitHub page.

## Guidelines

- Keep inline styles for content scripts — avoids GitHub CSS conflicts and CSP issues
- Test against a real GitHub repo, not mocks
- One concern per PR — keep changes focused and easy to review

## Reporting bugs

Open an issue using the [bug report template](.github/ISSUE_TEMPLATE/bug_report.md).
