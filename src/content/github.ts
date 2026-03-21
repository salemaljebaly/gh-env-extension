/**
 * GitHub page detection and DOM selectors.
 *
 * Multiple fallback selectors per element — GitHub's UI changes
 * occasionally, so we try the most specific first and fall back.
 */

export const SELECTORS = {
  // On the "new secret" page
  secretNameInput: [
    'input[name="secret[name]"]',
    'input[id*="secret"][id*="name"]',
    'input[placeholder*="Secret name"]',
    '#secret_name',
  ],
  secretValueTextarea: [
    'textarea[name="secret[value]"]',
    'textarea[id*="secret"][id*="value"]',
    'textarea[placeholder*="Secret value"]',
    '#secret_value',
  ],
  submitButton: [
    'button[type="submit"]',
    'input[type="submit"]',
  ],

  // On the secrets list page — "New repository secret" button
  newSecretLink: [
    'a[href$="/secrets/actions/new"]',
    'a[href*="/secrets/actions/new"]',
    'a[data-testid="new-secret-link"]',
    'a[href*="secrets/new"]',
  ],
  // Fallback containers to insert the button into (if no anchor found)
  pageHeader: [
    '.js-action-offset',
    '[data-hpc] > div:first-child',
    '.Subhead',
    '.d-flex.flex-justify-between',
    'h2',
    'main h1',
    'main',
  ],
};

export function isSecretsListPage(): boolean {
  return /\/settings\/secrets\/actions\/?$/.test(window.location.pathname);
}

export function isNewSecretPage(): boolean {
  return /\/settings\/secrets\/actions\/new\/?$/.test(window.location.pathname);
}

export function isGitHubSecretsPage(): boolean {
  return isSecretsListPage() || isNewSecretPage();
}

export function getCurrentRepo(): string {
  // Extracts "owner/repo" from github.com/owner/repo/...
  const match = window.location.pathname.match(/^\/([^/]+\/[^/]+)/);
  return match ? match[1] : '';
}

export function queryElement<T extends HTMLElement>(selectors: string[]): T | null {
  for (const selector of selectors) {
    const el = document.querySelector<T>(selector);
    if (el) return el;
  }
  return null;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Reads all secret names currently visible on the secrets list page.
 * GitHub renders each name as: <code data-testid="NAME-name">NAME</code>
 */
export function getExistingSecretNames(): string[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('code[data-testid$="-name"]')
  )
    .map(el => el.textContent?.trim() ?? '')
    .filter(Boolean);
}

export function isEditSecretPage(): boolean {
  return /\/settings\/secrets\/actions\/[^/]+\/edit\/?$/.test(window.location.pathname);
}
