/**
 * Injects the bulk-upload UI panel into GitHub's secrets list page.
 *
 * Uses inline styles exclusively — avoids conflicts with GitHub's CSS
 * and sidesteps CSP issues that would block injected stylesheets.
 */

import { parseEnvFile, parseEnvContent } from '@/lib/env-parser';
import { maskValue } from '@/lib/masker';
import { sessionSet } from '@/lib/session';
import { getCurrentRepo, getExistingSecretNames, queryElement, SELECTORS } from './github';
import type { DeleteQueue, EnvSecret, UploadQueue } from '@/types';

const PANEL_ID = 'secretdrop-panel';

export function injectBulkUploadButton(): void {
  if (document.getElementById('secretdrop-fab')) return;
  document.body.appendChild(buildFAB());
}

function buildFAB(): HTMLDivElement {
  const fab = document.createElement('div');
  fab.id = 'secretdrop-fab';
  Object.assign(fab.style, {
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    zIndex: '2147483647',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '8px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  });

  const btn = document.createElement('button');
  btn.id = 'secretdrop-btn';
  btn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:6px"><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/></svg>Bulk Upload .env`;
  Object.assign(btn.style, {
    padding: '10px 18px',
    fontSize: '14px',
    fontWeight: '600',
    borderRadius: '8px',
    border: '1px solid #388bfd',
    background: '#1f6feb',
    color: '#ffffff',
    cursor: 'pointer',
    boxShadow: '0 4px 14px rgba(0,0,0,0.5)',
    whiteSpace: 'nowrap',
  });

  btn.addEventListener('mouseenter', () => { btn.style.background = '#388bfd'; });
  btn.addEventListener('mouseleave', () => { btn.style.background = '#1f6feb'; });
  btn.addEventListener('click', () => togglePanel(fab));

  fab.appendChild(btn);
  return fab;
}

function togglePanel(fab: HTMLElement): void {
  const existing = document.getElementById(PANEL_ID);
  if (existing) { existing.remove(); return; }
  renderPanel(fab);
}

function renderPanel(fab: HTMLElement): void {
  const existingSecrets = getExistingSecretNames();
  const hasExisting = existingSecrets.length > 0;

  const panel = document.createElement('div');
  panel.id = PANEL_ID;
  Object.assign(panel.style, {
    width: '420px',
    padding: '20px',
    background: '#161b22',
    border: '1px solid #30363d',
    borderRadius: '8px',
    color: '#c9d1d9',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSize: '14px',
    boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
    maxHeight: '80vh',
    overflowY: 'auto',
  });

  panel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
      <strong style="font-size:16px;display:flex;align-items:center;gap:7px">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3fb950" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/>
          <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>
        </svg>
        SecretDrop — Bulk Upload
      </strong>
      <button id="secretdrop-close" style="background:none;border:none;color:#8b949e;cursor:pointer;padding:2px;display:flex;align-items:center">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    </div>

    <div id="secretdrop-dropzone" style="
      border:2px dashed #30363d;border-radius:6px;padding:24px;
      text-align:center;cursor:pointer;transition:border-color 0.2s;margin-bottom:12px;
    ">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#8b949e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:8px;display:block;margin-left:auto;margin-right:auto">
        <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>
        <polyline points="13 2 13 9 20 9"/>
      </svg>
      <div>Drop your <code>.env</code> file here, or <label for="secretdrop-file-input" style="color:#58a6ff;cursor:pointer;text-decoration:underline">click to select</label></div>
      <input id="secretdrop-file-input" type="file" accept=".env,text/plain" style="display:none" />
    </div>

    <div style="text-align:center;color:#8b949e;margin-bottom:12px;font-size:12px">— or paste your .env contents —</div>

    <textarea id="secretdrop-paste" placeholder="KEY=value&#10;ANOTHER_KEY=another_value" style="
      width:100%;height:80px;background:#0d1117;border:1px solid #30363d;
      border-radius:6px;color:#c9d1d9;font-family:monospace;font-size:12px;
      padding:8px;resize:vertical;box-sizing:border-box;
    "></textarea>

    <div id="secretdrop-preview" style="margin-top:12px;display:none"></div>

    <div style="display:flex;gap:8px;margin-top:16px">
      <button id="secretdrop-parse-btn" style="
        padding:6px 16px;border-radius:6px;border:1px solid #30363d;
        background:#21262d;color:#c9d1d9;cursor:pointer;font-size:13px;
      ">Preview</button>
      <button id="secretdrop-upload-btn" style="
        padding:6px 16px;border-radius:6px;border:none;
        background:#238636;color:#fff;cursor:pointer;font-size:13px;display:none;
      ">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:5px">
          <line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>
        </svg>
        Upload All
      </button>
    </div>

    <div id="secretdrop-status" style="margin-top:12px;display:none"></div>

    ${hasExisting ? `
    <div style="margin-top:16px;padding-top:16px;border-top:1px solid #30363d">
      <div style="font-size:10px;font-weight:600;color:#8b949e;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:8px">Danger Zone</div>
      <button id="secretdrop-delete-all" style="
        width:100%;padding:8px 12px;border-radius:6px;border:1px solid #f85149;
        background:#160b0b;color:#f85149;cursor:pointer;font-size:13px;
        display:flex;align-items:center;gap:6px;box-sizing:border-box;
      ">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
        </svg>
        Delete all ${existingSecrets.length} secret${existingSecrets.length !== 1 ? 's' : ''} from GitHub
      </button>
    </div>
    ` : ''}
  `;

  fab.insertAdjacentElement('afterbegin', panel);

  document.getElementById('secretdrop-close')?.addEventListener('click', () => panel.remove());

  const fileInput = document.getElementById('secretdrop-file-input') as HTMLInputElement;
  const dropzone = document.getElementById('secretdrop-dropzone')!;
  const pasteArea = document.getElementById('secretdrop-paste') as HTMLTextAreaElement;

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (file) await handleFileSelected(file);
  });

  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.style.borderColor = '#58a6ff'; });
  dropzone.addEventListener('dragleave', () => { dropzone.style.borderColor = '#30363d'; });
  dropzone.addEventListener('drop', async (e) => {
    e.preventDefault();
    dropzone.style.borderColor = '#30363d';
    const file = e.dataTransfer?.files?.[0];
    if (file) await handleFileSelected(file);
  });

  document.getElementById('secretdrop-parse-btn')?.addEventListener('click', () => {
    const content = pasteArea.value.trim();
    if (content) handleParsedContent(content);
  });

  if (hasExisting) {
    document.getElementById('secretdrop-delete-all')?.addEventListener('click', () => {
      startDeleteAll(existingSecrets);
    });
  }
}

let _pendingSecrets: EnvSecret[] = [];
let _existingKeys: string[] = [];
let _overwrite = false;

async function handleFileSelected(file: File): Promise<void> {
  const result = await parseEnvFile(file);
  _pendingSecrets = result.secrets;
  showPreview(result.secrets, result.skipped.length);
}

function handleParsedContent(content: string): void {
  const result = parseEnvContent(content);
  _pendingSecrets = result.secrets;
  showPreview(result.secrets, result.skipped.length);
}

function showPreview(secrets: EnvSecret[], skippedCount: number): void {
  _existingKeys = getExistingSecretNames();
  _overwrite = false;

  const previewEl = document.getElementById('secretdrop-preview')!;
  const uploadBtn = document.getElementById('secretdrop-upload-btn') as HTMLButtonElement;

  if (secrets.length === 0) {
    previewEl.style.display = 'block';
    previewEl.innerHTML = `<div style="color:#f85149">No valid secrets found.${skippedCount > 0 ? ` (${skippedCount} lines skipped)` : ''}</div>`;
    uploadBtn.style.display = 'none';
    return;
  }

  const newCount = secrets.filter(s => !_existingKeys.includes(s.key)).length;
  const existCount = secrets.length - newCount;

  const rows = secrets.map(s => {
    const exists = _existingKeys.includes(s.key);
    const badge = exists
      ? `<span style="background:#2d1b00;border:1px solid #d29922;color:#e3b341;border-radius:4px;font-size:10px;padding:1px 6px;white-space:nowrap">EXISTS</span>`
      : `<span style="background:#0b2a0f;border:1px solid #238636;color:#3fb950;border-radius:4px;font-size:10px;padding:1px 6px;white-space:nowrap">NEW</span>`;
    return `
      <tr>
        <td style="padding:4px 8px;font-family:monospace;color:#79c0ff">${escapeHtml(s.key)}</td>
        <td style="padding:4px 8px;font-family:monospace;color:#8b949e">${escapeHtml(maskValue(s.value))}</td>
        <td style="padding:4px 8px">${badge}</td>
      </tr>`;
  }).join('');

  const summaryParts: string[] = [`<strong style="color:#c9d1d9">${secrets.length}</strong> secrets`];
  if (newCount > 0) summaryParts.push(`<span style="color:#3fb950">${newCount} new</span>`);
  if (existCount > 0) summaryParts.push(`<span style="color:#e3b341">${existCount} already on GitHub</span>`);
  if (skippedCount > 0) summaryParts.push(`<span style="color:#8b949e">${skippedCount} skipped</span>`);

  previewEl.style.display = 'block';
  previewEl.innerHTML = `
    <div style="font-size:12px;color:#8b949e;margin-bottom:8px">
      Found ${summaryParts.join(' · ')}
    </div>
    ${existCount > 0 ? `
    <div id="secretdrop-mode-toggle" style="display:flex;align-items:center;gap:6px;margin-bottom:8px">
      <span style="font-size:12px;color:#8b949e">Existing:</span>
      <button id="secretdrop-mode-skip" style="padding:3px 10px;border-radius:4px;font-size:12px;cursor:pointer;border:1px solid #238636;background:#0b2a0f;color:#3fb950;font-weight:500">Skip</button>
      <button id="secretdrop-mode-overwrite" style="padding:3px 10px;border-radius:4px;font-size:12px;cursor:pointer;border:1px solid #30363d;background:#21262d;color:#8b949e">Overwrite</button>
    </div>
    ` : ''}
    <table style="width:100%;border-collapse:collapse;background:#0d1117;border:1px solid #21262d;border-radius:6px;overflow:hidden">
      <thead>
        <tr style="background:#161b22">
          <th style="padding:6px 8px;text-align:left;color:#8b949e;font-weight:500;font-size:12px">KEY</th>
          <th style="padding:6px 8px;text-align:left;color:#8b949e;font-weight:500;font-size:12px">VALUE</th>
          <th style="padding:6px 8px;text-align:left;color:#8b949e;font-weight:500;font-size:12px">STATUS</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;

  document.getElementById('secretdrop-mode-skip')?.addEventListener('click', () => setMode(false));
  document.getElementById('secretdrop-mode-overwrite')?.addEventListener('click', () => setMode(true));

  uploadBtn.style.display = 'inline-block';
  uploadBtn.onclick = () => startUpload(secrets);
}

function setMode(overwrite: boolean): void {
  _overwrite = overwrite;
  const skipBtn = document.getElementById('secretdrop-mode-skip') as HTMLButtonElement | null;
  const owBtn = document.getElementById('secretdrop-mode-overwrite') as HTMLButtonElement | null;
  if (!skipBtn || !owBtn) return;

  if (overwrite) {
    Object.assign(owBtn.style, { borderColor: '#d29922', background: '#2d1b00', color: '#e3b341', fontWeight: '500' });
    Object.assign(skipBtn.style, { borderColor: '#30363d', background: '#21262d', color: '#8b949e', fontWeight: 'normal' });
  } else {
    Object.assign(skipBtn.style, { borderColor: '#238636', background: '#0b2a0f', color: '#3fb950', fontWeight: '500' });
    Object.assign(owBtn.style, { borderColor: '#30363d', background: '#21262d', color: '#8b949e', fontWeight: 'normal' });
  }
}

async function startUpload(secrets: EnvSecret[]): Promise<void> {
  const repo = getCurrentRepo();
  if (!repo) {
    showStatus('error', 'Could not detect repository. Are you on a GitHub repo page?');
    return;
  }

  // In skip mode: filter out secrets already on GitHub before queuing
  const secretsToUpload = _overwrite
    ? secrets
    : secrets.filter(s => !_existingKeys.includes(s.key));

  if (secretsToUpload.length === 0) {
    showStatus('info', 'All secrets already exist on GitHub — nothing to upload.');
    return;
  }

  const skippedByFilter = secrets.length - secretsToUpload.length;

  const queue: UploadQueue = {
    secrets: secretsToUpload,
    currentIndex: 0,
    repo,
    startedAt: Date.now(),
    overwrite: _overwrite,
    existingKeys: _existingKeys,
  };

  await sessionSet({ secretdrop_queue: queue });

  const msg = skippedByFilter > 0
    ? `Uploading ${secretsToUpload.length} secrets (${skippedByFilter} skipped — already exist)…`
    : `Starting upload of ${secretsToUpload.length} secrets…`;
  showStatus('info', msg);

  // Navigate to the first secret's form page
  const firstSecret = secretsToUpload[0];
  const firstNeedsEdit = _overwrite && _existingKeys.includes(firstSecret.key);

  if (!firstNeedsEdit) {
    const newSecretLink = queryElement<HTMLAnchorElement>(SELECTORS.newSecretLink);
    if (newSecretLink) {
      newSecretLink.click();
      return;
    }
  }

  window.location.href = firstNeedsEdit
    ? `https://github.com/${repo}/settings/secrets/actions/${encodeURIComponent(firstSecret.key)}/edit`
    : `https://github.com/${repo}/settings/secrets/actions/new`;
}

async function startDeleteAll(names: string[]): Promise<void> {
  const repo = getCurrentRepo();
  if (!repo) return;

  const deleteQueue: DeleteQueue = { names, repo, deletedCount: 0 };
  await sessionSet({ secretdrop_delete_queue: deleteQueue });

  document.getElementById(PANEL_ID)?.remove();

  // Signal the list-page handler to start processing the delete queue
  document.dispatchEvent(new CustomEvent('secretdrop:start'));
}

function showStatus(type: 'info' | 'error' | 'success', message: string): void {
  const el = document.getElementById('secretdrop-status')!;
  const colors = {
    info: { bg: '#161b22', border: '#1f6feb', text: '#58a6ff' },
    error: { bg: '#160b0b', border: '#f85149', text: '#f85149' },
    success: { bg: '#0b2a0f', border: '#238636', text: '#3fb950' },
  };
  const c = colors[type];
  el.style.cssText = `display:block;padding:10px 12px;border-radius:6px;border:1px solid ${c.border};background:${c.bg};color:${c.text}`;
  el.textContent = message;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
