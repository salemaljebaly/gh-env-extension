/**
 * Content script entry point.
 *
 * Behaviors depending on which GitHub page we're on:
 *
 * 1. Secrets LIST page  → inject "Bulk Upload" button + panel
 *                          process delete queue if active
 *                          continue upload queue if active
 * 2. New Secret page    → auto-fill and submit the new-secret form
 * 3. Edit Secret page   → auto-fill and submit the edit-secret form (overwrite mode)
 */

import { isSecretsListPage, isNewSecretPage, isEditSecretPage, sleep } from './github';
import { injectBulkUploadButton } from './injector';
import { fillAndSubmit, fillAndSubmitEdit, deleteSecretFromList } from './automator';
import { sessionGet, sessionRemove, sessionSet } from '@/lib/session';
import type { DeleteQueue, UploadQueue, UploadProgress } from '@/types';

// Debounce init() — turbo:load and turbo:render can both fire for the same
// navigation, which would cause double-processing and wrong counts.
let _initTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleInit(): void {
  if (_initTimer) clearTimeout(_initTimer);
  _initTimer = setTimeout(() => {
    _initTimer = null;
    init().catch(console.error);
  }, 80);
}

async function init(): Promise<void> {
  if (isSecretsListPage()) {
    await handleListPage();
  } else if (isNewSecretPage()) {
    await handleNewSecretPage();
  } else if (isEditSecretPage()) {
    await handleEditSecretPage();
  }
}

async function handleListPage(): Promise<void> {
  // 1. Delete queue takes priority over upload queue
  const deleteQueue = await sessionGet<DeleteQueue>('secretdrop_delete_queue');
  if (deleteQueue && deleteQueue.names.length > 0) {
    await handleDeleteQueue(deleteQueue);
    return;
  }

  // 2. Upload queue — navigate to the correct form page for the next secret
  const queue = await sessionGet<UploadQueue>('secretdrop_queue');
  if (queue && queue.currentIndex < queue.secrets.length) {
    await sleep(300);
    const secret = queue.secrets[queue.currentIndex];
    const shouldEdit = queue.overwrite && queue.existingKeys?.includes(secret.key);
    window.location.href = shouldEdit
      ? `https://github.com/${queue.repo}/settings/secrets/actions/${encodeURIComponent(secret.key)}/edit`
      : `https://github.com/${queue.repo}/settings/secrets/actions/new`;
    return;
  }

  // 3. No active queue — inject the FAB
  injectBulkUploadButton();

  // 4. Show upload completion banner if one just finished
  const progress = await sessionGet<UploadProgress>('secretdrop_progress');
  if (progress?.status === 'done') {
    showCompletionBanner(progress);
    await sessionRemove('secretdrop_progress');
    await sessionRemove('secretdrop_queue');
  }
}

async function handleDeleteQueue(queue: DeleteQueue): Promise<void> {
  const name = queue.names[0];
  const ok = await deleteSecretFromList(name);

  const updatedQueue: DeleteQueue = {
    ...queue,
    names: queue.names.slice(1),
    deletedCount: queue.deletedCount + (ok ? 1 : 0),
  };

  if (updatedQueue.names.length === 0) {
    await sessionRemove('secretdrop_delete_queue');
    showDeletionBanner(updatedQueue.deletedCount, queue.names.length + queue.deletedCount);
    injectBulkUploadButton();
  } else {
    await sessionSet({ secretdrop_delete_queue: updatedQueue });
    await sleep(1000); // wait for GitHub to update the DOM after deletion
    scheduleInit();
  }
}

async function handleNewSecretPage(): Promise<void> {
  const queue = await sessionGet<UploadQueue>('secretdrop_queue');

  if (!queue || queue.currentIndex >= queue.secrets.length) {
    if (queue) {
      await sleep(200);
      window.location.href = `https://github.com/${queue.repo}/settings/secrets/actions`;
    }
    return;
  }

  await sleep(600); // wait for GitHub's React form to fully mount

  // Detect "already exists" error from the PREVIOUS submission
  // (safety net — in skip mode these are pre-filtered, but can still happen)
  const flashError = document.querySelector<HTMLElement>(
    '.flash-error, [data-flash-error], .flash.flash-error'
  );
  if (flashError && queue.currentIndex > 0) {
    const text = flashError.textContent?.toLowerCase() ?? '';
    if (text.includes('already') || text.includes('taken') || text.includes('exist')) {
      console.log('[SecretDrop] Previous secret already exists — marking as skipped');
      const prog = await sessionGet<UploadProgress>('secretdrop_progress');
      if (prog && prog.succeeded > 0) {
        prog.succeeded -= 1;
        prog.skipped = (prog.skipped ?? 0) + 1;
        const prevSecret = queue.secrets[queue.currentIndex - 1];
        if (prevSecret) prog.skippedKeys = [...(prog.skippedKeys ?? []), prevSecret.key];
        await sessionSet({ secretdrop_progress: prog });
      }
    }
  }

  const secret = queue.secrets[queue.currentIndex];
  showProgressBanner(queue.currentIndex + 1, queue.secrets.length, secret.key);

  const ok = await fillAndSubmit(secret.key, secret.value);
  if (!ok) {
    await updateProgress(queue, 'failed');
    return;
  }

  await advanceQueue(queue);
}

async function handleEditSecretPage(): Promise<void> {
  const queue = await sessionGet<UploadQueue>('secretdrop_queue');

  if (!queue || queue.currentIndex >= queue.secrets.length) {
    if (queue) {
      await sleep(200);
      window.location.href = `https://github.com/${queue.repo}/settings/secrets/actions`;
    }
    return;
  }

  await sleep(600);

  const secret = queue.secrets[queue.currentIndex];
  showProgressBanner(queue.currentIndex + 1, queue.secrets.length, secret.key, true);

  const ok = await fillAndSubmitEdit(secret.value);
  if (!ok) {
    await updateProgress(queue, 'failed');
    return;
  }

  await advanceQueue(queue);
}

async function advanceQueue(queue: UploadQueue): Promise<void> {
  const updatedQueue: UploadQueue = { ...queue, currentIndex: queue.currentIndex + 1 };
  const existingProgress = await sessionGet<UploadProgress>('secretdrop_progress');

  const progress: UploadProgress = existingProgress ?? {
    total: queue.secrets.length,
    succeeded: 0,
    skipped: 0,
    failed: 0,
    status: 'running',
    failedKeys: [],
    skippedKeys: [],
  };

  progress.succeeded += 1;

  if (updatedQueue.currentIndex >= queue.secrets.length) {
    progress.status = 'done';
    await sessionSet({ secretdrop_queue: updatedQueue, secretdrop_progress: progress });
    await sleep(300);
    window.location.href = `https://github.com/${queue.repo}/settings/secrets/actions`;
  } else {
    await sessionSet({ secretdrop_queue: updatedQueue, secretdrop_progress: progress });

    // GitHub sometimes updates existing secrets via AJAX without navigating away.
    // Only call scheduleInit if the URL hasn't changed — if turbo already navigated,
    // turbo:load/render will fire scheduleInit and we must not double-process.
    const urlBeforeWait = window.location.href;
    await sleep(1000);
    if (window.location.href === urlBeforeWait && (isNewSecretPage() || isEditSecretPage())) {
      scheduleInit();
    }
  }
}

async function updateProgress(queue: UploadQueue, result: 'failed' | 'skipped'): Promise<void> {
  const existing = await sessionGet<UploadProgress>('secretdrop_progress');
  const progress: UploadProgress = existing ?? {
    total: queue.secrets.length,
    succeeded: 0,
    skipped: 0,
    failed: 0,
    status: 'running',
    failedKeys: [],
    skippedKeys: [],
  };

  const secret = queue.secrets[queue.currentIndex];
  if (result === 'failed') {
    progress.failed += 1;
    if (secret) progress.failedKeys.push(secret.key);
  } else {
    progress.skipped += 1;
    if (secret) progress.skippedKeys.push(secret.key);
  }

  await sessionSet({ secretdrop_progress: progress });
}

// ─── SVG icon constants ────────────────────────────────────────────────────

const SVG_LEAF = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3fb950" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`;
const SVG_CHECK = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:3px"><polyline points="20 6 9 17 4 12"/></svg>`;
const SVG_SKIP = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:3px"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>`;
const SVG_X = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:3px"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
const SVG_TRASH = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:3px"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;

// ─── Banners ───────────────────────────────────────────────────────────────

function showProgressBanner(current: number, total: number, key: string, isEdit = false): void {
  document.getElementById('secretdrop-progress-banner')?.remove();

  const banner = document.createElement('div');
  banner.id = 'secretdrop-progress-banner';
  Object.assign(banner.style, {
    position: 'fixed',
    top: '16px',
    right: '16px',
    zIndex: '99999',
    padding: '12px 16px',
    background: '#161b22',
    border: `1px solid ${isEdit ? '#d29922' : '#1f6feb'}`,
    borderRadius: '8px',
    color: isEdit ? '#e3b341' : '#58a6ff',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSize: '13px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  });
  banner.innerHTML = `
    <div style="display:flex;align-items:center;gap:6px;font-weight:600">
      ${SVG_LEAF}<span>SecretDrop</span>
      <span style="color:#8b949e;font-weight:400">— ${isEdit ? 'overwriting' : 'uploading'} ${current}/${total}</span>
    </div>
    <div style="color:#8b949e;font-family:monospace;font-size:12px;padding-left:20px">${key}</div>
  `;
  document.body.appendChild(banner);
}

function showCompletionBanner(progress: UploadProgress): void {
  const hasIssues = progress.failed > 0 || progress.skipped > 0;
  const banner = document.createElement('div');
  Object.assign(banner.style, {
    padding: '12px 16px',
    margin: '12px 0',
    borderRadius: '8px',
    border: `1px solid ${hasIssues ? '#f0883e' : '#238636'}`,
    background: hasIssues ? '#1c1107' : '#0b2a0f',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSize: '13px',
  });

  const parts: string[] = [];
  if (progress.succeeded > 0)
    parts.push(`<span style="color:#3fb950">${SVG_CHECK}${progress.succeeded} uploaded</span>`);
  if (progress.skipped > 0)
    parts.push(`<span style="color:#8b949e">${SVG_SKIP}${progress.skipped} skipped</span>`);
  if (progress.failed > 0)
    parts.push(`<span style="color:#f85149">${SVG_X}${progress.failed} failed</span>`);

  banner.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      <span style="display:flex;align-items:center;gap:5px;font-weight:600;color:#c9d1d9">${SVG_LEAF}SecretDrop</span>
      ${parts.join('<span style="color:#30363d">·</span>')}
    </div>
  `;

  if (progress.skipped > 0) {
    banner.innerHTML += `<div style="font-size:12px;margin-top:6px;color:#8b949e;font-family:monospace">Skipped: ${progress.skippedKeys.join(', ')}</div>`;
  }
  if (progress.failed > 0 && progress.failedKeys.length > 0) {
    banner.innerHTML += `<div style="font-size:12px;margin-top:4px;color:#f85149;font-family:monospace">Failed: ${progress.failedKeys.join(', ')}</div>`;
  }

  const container = document.querySelector('.js-secrets-list, main, [data-hpc]');
  (container ?? document.body).insertAdjacentElement('afterbegin', banner);
  setTimeout(() => banner.remove(), 10_000);
}

function showDeletionBanner(deleted: number, total: number): void {
  const banner = document.createElement('div');
  Object.assign(banner.style, {
    padding: '12px 16px',
    margin: '12px 0',
    borderRadius: '8px',
    border: '1px solid #238636',
    background: '#0b2a0f',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSize: '13px',
  });

  const missed = total - deleted;
  banner.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      <span style="display:flex;align-items:center;gap:5px;font-weight:600;color:#c9d1d9">${SVG_LEAF}SecretDrop</span>
      <span style="color:#3fb950">${SVG_TRASH}${deleted} secret${deleted !== 1 ? 's' : ''} deleted</span>
      ${missed > 0 ? `<span style="color:#f85149">${SVG_X}${missed} failed</span>` : ''}
    </div>
  `;

  const container = document.querySelector('.js-secrets-list, main, [data-hpc]');
  (container ?? document.body).insertAdjacentElement('afterbegin', banner);
  setTimeout(() => banner.remove(), 8_000);
}

// ─── Event listeners ───────────────────────────────────────────────────────

// Debounce all event sources to prevent double-processing
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', scheduleInit);
} else {
  scheduleInit();
}

document.addEventListener('turbo:load', scheduleInit);
document.addEventListener('turbo:render', scheduleInit);

// Triggered by injector when a delete-all or upload is queued while already on the list page
document.addEventListener('secretdrop:start', scheduleInit);
