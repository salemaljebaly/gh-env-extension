/**
 * Background service worker.
 *
 * Responsibilities:
 *  - Expose queue and progress data to the popup via message passing
 *  - Initialize extension storage on install
 */

import type { Message, UploadQueue, UploadProgress, TabInfo } from '@/types';

chrome.runtime.onInstalled.addListener(() => {
  console.log('[SecretDrop] Extension installed');
});

chrome.runtime.onMessage.addListener(
  (message: Message, _sender, sendResponse: (response: unknown) => void) => {
    handleMessage(message).then(sendResponse);
    return true; // keep channel open for async response
  }
);

async function handleMessage(message: Message): Promise<unknown> {
  switch (message.type) {
    case 'GET_QUEUE': {
      const data = await chrome.storage.session.get('secretdrop_queue') as {
        secretdrop_queue?: UploadQueue;
      };
      return data.secretdrop_queue ?? null;
    }

    case 'GET_PROGRESS': {
      const data = await chrome.storage.session.get('secretdrop_progress') as {
        secretdrop_progress?: UploadProgress;
      };
      return data.secretdrop_progress ?? null;
    }

    case 'CLEAR_QUEUE': {
      await chrome.storage.session.remove(['secretdrop_queue', 'secretdrop_progress']);
      return { success: true };
    }

    // Proxy handlers — content scripts cannot access chrome.storage.session directly
    case 'SESSION_GET': {
      const { key } = message.payload as { key: string };
      const data = await chrome.storage.session.get(key);
      return data[key] ?? null;
    }

    case 'SESSION_SET': {
      const { items } = message.payload as { items: Record<string, unknown> };
      await chrome.storage.session.set(items);
      return { success: true };
    }

    case 'SESSION_REMOVE': {
      const { keys } = message.payload as { keys: string | string[] };
      await chrome.storage.session.remove(keys as string[]);
      return { success: true };
    }

    case 'GET_TAB_INFO': {
      return getActiveTabInfo();
    }

    default:
      return null;
  }
}

async function getActiveTabInfo(): Promise<TabInfo> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? '';
  const match = url.match(/github\.com\/([^/]+\/[^/]+)\/settings\/secrets/);
  return {
    isSecretPage: !!match,
    repo: match ? match[1] : '',
  };
}
