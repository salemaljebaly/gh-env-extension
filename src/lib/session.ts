/**
 * Session storage helpers for content scripts.
 *
 * chrome.storage.session is NOT available in content scripts — only in
 * service workers and extension pages. These helpers proxy calls through
 * the service worker via message passing.
 */

export async function sessionGet<T>(key: string): Promise<T | undefined> {
  const result = await chrome.runtime.sendMessage({
    type: 'SESSION_GET',
    payload: { key },
  });
  return result as T | undefined;
}

export async function sessionSet(items: Record<string, unknown>): Promise<void> {
  await chrome.runtime.sendMessage({
    type: 'SESSION_SET',
    payload: { items },
  });
}

export async function sessionRemove(keys: string | string[]): Promise<void> {
  await chrome.runtime.sendMessage({
    type: 'SESSION_REMOVE',
    payload: { keys },
  });
}
