/**
 * Content script entry point.
 *
 * Two behaviors depending on which GitHub page we're on:
 *
 * 1. Secrets LIST page  → inject "Bulk Upload" button + panel
 * 2. New Secret page    → if an upload queue exists, auto-fill and submit
 */

import { isSecretsListPage, isNewSecretPage, sleep } from './github';
import { injectBulkUploadButton } from './injector';
import { fillAndSubmit } from './automator';
import { sessionGet, sessionRemove, sessionSet } from '@/lib/session';
import type { UploadQueue, UploadProgress } from '@/types';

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
  }
}

async function handleListPage(): Promise<void> {
  // If an upload is in progress, continue — navigate to /new for the next secret
  const queue = await sessionGet<UploadQueue>('envseeder_queue');
  if (queue && queue.currentIndex < queue.secrets.length) {
    await sleep(300);
    window.location.href = `https://github.com/${queue.repo}/settings/secrets/actions/new`;
    return;
  }

  // No active queue — inject the bulk upload button
  injectBulkUploadButton();

  // Show completion banner if an upload just finished
  const progress = await sessionGet<UploadProgress>('envseeder_progress');
  if (progress?.status === 'done') {
    showCompletionBanner(progress);
    await sessionRemove('envseeder_progress');
    await sessionRemove('envseeder_queue');
  }
}

async function handleNewSecretPage(): Promise<void> {
  const queue = await sessionGet<UploadQueue>('envseeder_queue');

  // FIX 2: queue finished but we're still on /new — go back to list
  if (!queue || queue.currentIndex >= queue.secrets.length) {
    if (queue) {
      await sleep(200);
      window.location.href = `https://github.com/${queue.repo}/settings/secrets/actions`;
    }
    return;
  }

  await sleep(600); // wait for GitHub's React form to fully mount

  // FIX 1: detect "already exists" error from the PREVIOUS submission
  // GitHub stays on /new when a secret is duplicate, showing a flash error
  const flashError = document.querySelector<HTMLElement>(
    '.flash-error, [data-flash-error], .flash.flash-error'
  );
  if (flashError && queue.currentIndex > 0) {
    const text = flashError.textContent?.toLowerCase() ?? '';
    if (text.includes('already') || text.includes('taken') || text.includes('exist')) {
      console.log('[EnvSeeder] Previous secret already exists — marking as skipped');
      const prog = await sessionGet<UploadProgress>('envseeder_progress');
      if (prog && prog.succeeded > 0) {
        prog.succeeded -= 1;
        prog.skipped = (prog.skipped ?? 0) + 1;
        const prevSecret = queue.secrets[queue.currentIndex - 1];
        if (prevSecret) prog.skippedKeys = [...(prog.skippedKeys ?? []), prevSecret.key];
        await sessionSet({ envseeder_progress: prog });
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

  // Advance queue
  const updatedQueue: UploadQueue = { ...queue, currentIndex: queue.currentIndex + 1 };
  const existingProgress = await sessionGet<UploadProgress>('envseeder_progress');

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
    await sessionSet({ envseeder_queue: updatedQueue, envseeder_progress: progress });
    await sleep(300);
    window.location.href = `https://github.com/${queue.repo}/settings/secrets/actions`;
  } else {
    await sessionSet({ envseeder_queue: updatedQueue, envseeder_progress: progress });

    // GitHub sometimes updates existing secrets via AJAX without navigating away.
    // In that case turbo events never fire and the process stalls on /new.
    // Wait briefly, then check — if still on /new, manually continue.
    await sleep(1000);
    if (isNewSecretPage()) {
      scheduleInit();
    }
  }
}

async function updateProgress(queue: UploadQueue, result: 'failed' | 'skipped'): Promise<void> {
  const existing = await sessionGet<UploadProgress>('envseeder_progress');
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

  await sessionSet({ envseeder_progress: progress });
}

function showProgressBanner(current: number, total: number, key: string): void {
  // Remove previous banner if any
  document.getElementById('envseeder-progress-banner')?.remove();

  const banner = document.createElement('div');
  banner.id = 'envseeder-progress-banner';
  Object.assign(banner.style, {
    position: 'fixed',
    top: '16px',
    right: '16px',
    zIndex: '99999',
    padding: '12px 18px',
    background: '#161b22',
    border: '1px solid #1f6feb',
    borderRadius: '8px',
    color: '#58a6ff',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSize: '13px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
  });
  banner.innerHTML = `
    🌱 <strong>EnvSeeder</strong> — uploading ${current}/${total}<br>
    <span style="color:#8b949e;font-family:monospace;font-size:12px">${key}</span>
  `;
  document.body.appendChild(banner);
}

function showCompletionBanner(progress: UploadProgress): void {
  const hasIssues = progress.failed > 0 || progress.skipped > 0;
  const banner = document.createElement('div');
  Object.assign(banner.style, {
    padding: '12px 18px',
    margin: '12px 0',
    borderRadius: '8px',
    border: `1px solid ${hasIssues ? '#f0883e' : '#238636'}`,
    background: hasIssues ? '#1c1107' : '#0b2a0f',
    color: hasIssues ? '#f0883e' : '#3fb950',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSize: '14px',
  });

  const parts = [
    `✅ ${progress.succeeded} uploaded`,
    progress.skipped > 0 ? `⏭️ ${progress.skipped} skipped (already existed)` : '',
    progress.failed > 0 ? `❌ ${progress.failed} failed` : '',
  ].filter(Boolean).join(' · ');

  banner.innerHTML = `🌱 <strong>EnvSeeder</strong> — ${parts}`;

  if (progress.skipped > 0) {
    banner.innerHTML += `<div style="font-size:12px;margin-top:4px;color:#8b949e">Skipped: ${progress.skippedKeys.join(', ')}</div>`;
  }

  const container = document.querySelector('.js-secrets-list, main, [data-hpc]');
  (container ?? document.body).insertAdjacentElement('afterbegin', banner);
  setTimeout(() => banner.remove(), 10_000);
}

// FIX 3: debounce all event sources to prevent double-processing
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', scheduleInit);
} else {
  scheduleInit();
}

document.addEventListener('turbo:load', scheduleInit);
document.addEventListener('turbo:render', scheduleInit);
