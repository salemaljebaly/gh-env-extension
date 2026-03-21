/**
 * Injects the bulk-upload UI panel into GitHub's secrets list page.
 *
 * Uses inline styles exclusively — avoids conflicts with GitHub's CSS
 * and sidesteps CSP issues that would block injected stylesheets.
 */

import { parseEnvFile, parseEnvContent } from '@/lib/env-parser';
import { maskValue } from '@/lib/masker';
import { sessionSet } from '@/lib/session';
import { getCurrentRepo, queryElement, SELECTORS } from './github';
import type { EnvSecret, UploadQueue } from '@/types';

const PANEL_ID = 'envseeder-panel';

export function injectBulkUploadButton(): void {
  if (document.getElementById('envseeder-fab')) return;

  const fab = buildFAB();
  document.body.appendChild(fab);
}

function buildFAB(): HTMLDivElement {
  const fab = document.createElement('div');
  fab.id = 'envseeder-fab';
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
  btn.id = 'envseeder-btn';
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
  if (existing) {
    existing.remove();
    return;
  }
  renderPanel(fab);
}

function renderPanel(fab: HTMLElement): void {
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
      <strong style="font-size:16px;display:flex;align-items:center;gap:7px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3fb950" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>EnvSeeder — Bulk Upload</strong>
      <button id="envseeder-close" style="background:none;border:none;color:#8b949e;cursor:pointer;padding:2px;display:flex;align-items:center"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
    </div>

    <div id="envseeder-dropzone" style="
      border:2px dashed #30363d;border-radius:6px;padding:24px;
      text-align:center;cursor:pointer;transition:border-color 0.2s;
      margin-bottom:12px;
    ">
      <div style="font-size:24px;margin-bottom:8px">📁</div>
      <div>Drop your <code>.env</code> file here, or <label for="envseeder-file-input" style="color:#58a6ff;cursor:pointer;text-decoration:underline">click to select</label></div>
      <input id="envseeder-file-input" type="file" accept=".env,text/plain" style="display:none" />
    </div>

    <div style="text-align:center;color:#8b949e;margin-bottom:12px;font-size:12px">— or paste your .env contents —</div>

    <textarea id="envseeder-paste" placeholder="KEY=value&#10;ANOTHER_KEY=another_value" style="
      width:100%;height:80px;background:#0d1117;border:1px solid #30363d;
      border-radius:6px;color:#c9d1d9;font-family:monospace;font-size:12px;
      padding:8px;resize:vertical;box-sizing:border-box;
    "></textarea>

    <div id="envseeder-preview" style="margin-top:12px;display:none"></div>

    <div style="display:flex;gap:8px;margin-top:16px">
      <button id="envseeder-parse-btn" style="
        padding:6px 16px;border-radius:6px;border:1px solid #30363d;
        background:#21262d;color:#c9d1d9;cursor:pointer;font-size:13px;
      ">Preview</button>
      <button id="envseeder-upload-btn" style="
        padding:6px 16px;border-radius:6px;border:none;
        background:#238636;color:#fff;cursor:pointer;font-size:13px;display:none;
      "><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:5px"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>Upload All</button>
    </div>

    <div id="envseeder-status" style="margin-top:12px;display:none"></div>
  `;

  // Insert panel above the FAB button
  fab.insertAdjacentElement('afterbegin', panel);

  // Wire up close button
  document.getElementById('envseeder-close')?.addEventListener('click', () => panel.remove());

  const fileInput = document.getElementById('envseeder-file-input') as HTMLInputElement;
  const dropzone = document.getElementById('envseeder-dropzone')!;
  const pasteArea = document.getElementById('envseeder-paste') as HTMLTextAreaElement;

  // File input
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (file) await handleFileSelected(file);
  });

  // Drag and drop
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.style.borderColor = '#58a6ff';
  });
  dropzone.addEventListener('dragleave', () => {
    dropzone.style.borderColor = '#30363d';
  });
  dropzone.addEventListener('drop', async (e) => {
    e.preventDefault();
    dropzone.style.borderColor = '#30363d';
    const file = e.dataTransfer?.files?.[0];
    if (file) await handleFileSelected(file);
  });

  // Parse button (for pasted content)
  document.getElementById('envseeder-parse-btn')?.addEventListener('click', () => {
    const content = pasteArea.value.trim();
    if (content) handleParsedContent(content);
  });
}

let _pendingSecrets: EnvSecret[] = [];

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
  const previewEl = document.getElementById('envseeder-preview')!;
  const uploadBtn = document.getElementById('envseeder-upload-btn') as HTMLButtonElement;

  if (secrets.length === 0) {
    previewEl.style.display = 'block';
    previewEl.innerHTML = `<div style="color:#f85149">No valid secrets found.${skippedCount > 0 ? ` (${skippedCount} lines skipped)` : ''}</div>`;
    uploadBtn.style.display = 'none';
    return;
  }

  const rows = secrets
    .map(
      (s) => `
      <tr>
        <td style="padding:4px 8px;font-family:monospace;color:#79c0ff">${escapeHtml(s.key)}</td>
        <td style="padding:4px 8px;font-family:monospace;color:#8b949e">${escapeHtml(maskValue(s.value))}</td>
      </tr>`
    )
    .join('');

  previewEl.style.display = 'block';
  previewEl.innerHTML = `
    <div style="font-size:12px;color:#8b949e;margin-bottom:6px">
      Found <strong style="color:#c9d1d9">${secrets.length}</strong> secrets
      ${skippedCount > 0 ? `<span style="color:#f0883e"> · ${skippedCount} skipped</span>` : ''}
    </div>
    <table style="width:100%;border-collapse:collapse;background:#0d1117;border:1px solid #21262d;border-radius:6px;overflow:hidden">
      <thead>
        <tr style="background:#161b22">
          <th style="padding:6px 8px;text-align:left;color:#8b949e;font-weight:500;font-size:12px">KEY</th>
          <th style="padding:6px 8px;text-align:left;color:#8b949e;font-weight:500;font-size:12px">VALUE</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;

  uploadBtn.style.display = 'inline-block';
  uploadBtn.onclick = () => startUpload(secrets);
}

async function startUpload(secrets: EnvSecret[]): Promise<void> {
  const repo = getCurrentRepo();
  if (!repo) {
    showStatus('error', 'Could not detect repository. Are you on a GitHub repo page?');
    return;
  }

  const queue: UploadQueue = {
    secrets,
    currentIndex: 0,
    repo,
    environment: '',
    startedAt: Date.now(),
  };

  await sessionSet({ envseeder_queue: queue });

  showStatus('info', `Starting upload of ${secrets.length} secrets…`);

  // Navigate to the new secret page — the content script on that page
  // will detect the queue and auto-fill the first secret
  const newSecretLink = queryElement<HTMLAnchorElement>(SELECTORS.newSecretLink);
  if (newSecretLink) {
    newSecretLink.click();
  } else {
    window.location.href = `https://github.com/${repo}/settings/secrets/actions/new`;
  }
}

function showStatus(type: 'info' | 'error' | 'success', message: string): void {
  const el = document.getElementById('envseeder-status')!;
  const colors = {
    info: { bg: '#161b22', border: '#1f6feb', text: '#58a6ff' },
    error: { bg: '#160b0b', border: '#f85149', text: '#f85149' },
    success: { bg: '#0b2a0f', border: '#238636', text: '#3fb950' },
  };
  const c = colors[type];
  el.style.display = 'block';
  el.style.padding = '10px 12px';
  el.style.borderRadius = '6px';
  el.style.border = `1px solid ${c.border}`;
  el.style.background = c.bg;
  el.style.color = c.text;
  el.textContent = message;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
