/**
 * Background service worker.
 *
 * Responsibilities:
 *  - Expose queue and progress data to the popup via message passing
 *  - Initialize extension storage on install
 */

import type { Message, UploadQueue, UploadProgress, TabInfo } from '@/types';

chrome.runtime.onInstalled.addListener(() => {
  console.log('[EnvSeeder] Extension installed');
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
      const data = await chrome.storage.session.get('envseeder_queue') as {
        envseeder_queue?: UploadQueue;
      };
      return data.envseeder_queue ?? null;
    }

    case 'GET_PROGRESS': {
      const data = await chrome.storage.session.get('envseeder_progress') as {
        envseeder_progress?: UploadProgress;
      };
      return data.envseeder_progress ?? null;
    }

    case 'CLEAR_QUEUE': {
      await chrome.storage.session.remove(['envseeder_queue', 'envseeder_progress']);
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
