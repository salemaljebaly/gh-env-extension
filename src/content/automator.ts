/**
 * DOM automation for GitHub's React-controlled forms.
 *
 * GitHub's secret form uses React internally — direct .value assignment
 * won't trigger React's change detection. We use the native setter trick
 * (learned from secretpaste) to make React recognize the change.
 */

import { SELECTORS, queryElement, sleep } from './github';

function setNativeValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  value: string
): void {
  const prototype =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;

  const nativeSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;

  if (nativeSetter) {
    nativeSetter.call(el, value);
  } else {
    el.value = value;
  }

  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * Fill the GitHub "new secret" form with a key/value pair and submit it.
 * Returns true on success, false if any required element was not found.
 */
export async function fillAndSubmit(key: string, value: string): Promise<boolean> {
  const nameInput = queryElement<HTMLInputElement>(SELECTORS.secretNameInput);
  const valueTextarea = queryElement<HTMLTextAreaElement>(SELECTORS.secretValueTextarea);

  if (!nameInput || !valueTextarea) {
    console.log('[SecretDrop] form fields not found', { nameInput, valueTextarea });
    return false;
  }

  nameInput.focus();
  setNativeValue(nameInput, key);
  await sleep(150);

  valueTextarea.focus();
  setNativeValue(valueTextarea, value);
  await sleep(300);

  return trySubmit(nameInput);
}

/**
 * Fill and submit the GitHub "edit secret" form (value only — name is preset).
 * Used when overwriting an existing secret via its /edit URL.
 */
export async function fillAndSubmitEdit(value: string): Promise<boolean> {
  const valueTextarea = queryElement<HTMLTextAreaElement>(SELECTORS.secretValueTextarea);
  if (!valueTextarea) {
    console.log('[SecretDrop] Value textarea not found on edit page');
    return false;
  }

  valueTextarea.focus();
  setNativeValue(valueTextarea, value);
  await sleep(300);

  const allButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('button'));
  const saveBtn =
    allButtons.find(b => {
      const text = (b.textContent ?? '').trim().toLowerCase();
      return text.includes('save') || text.includes('update');
    }) ??
    allButtons.find(b => b.type === 'submit' || b.getAttribute('data-type') === 'submit');

  if (saveBtn) {
    saveBtn.removeAttribute('disabled');
    saveBtn.click();
    console.log('[SecretDrop] Edit form submitted:', saveBtn.textContent?.trim());
    return true;
  }

  console.log('[SecretDrop] No save/update button found on edit page');
  return false;
}

/**
 * Delete a specific secret by name from the secrets list page.
 * Traverses up from the secret's <code> element to find the delete button,
 * clicks it, then confirms the dialog that appears.
 */
export async function deleteSecretFromList(name: string): Promise<boolean> {
  const codeEl = document.querySelector<HTMLElement>(
    `code[data-testid="${CSS.escape(name)}-name"]`
  );
  if (!codeEl) {
    console.log(`[SecretDrop] Secret "${name}" not found in DOM`);
    return false;
  }

  let container: Element | null = codeEl.parentElement;
  while (container && container !== document.body) {
    const btn = findDeleteButton(container);
    if (btn) {
      btn.click();
      return waitAndConfirmDialog();
    }
    container = container.parentElement;
  }

  console.log(`[SecretDrop] No delete button found for "${name}"`);
  return false;
}

function findDeleteButton(container: Element): HTMLButtonElement | null {
  const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('button'));
  return (
    buttons.find(b => {
      const label = (b.getAttribute('aria-label') ?? '').toLowerCase();
      const testId = (b.getAttribute('data-testid') ?? '').toLowerCase();
      const text = (b.textContent ?? '').trim().toLowerCase();
      return label.includes('delete') || testId.includes('delete') || text === 'delete';
    }) ?? null
  );
}

async function waitAndConfirmDialog(): Promise<boolean> {
  for (let i = 0; i < 30; i++) {
    const confirmBtn = document.querySelector<HTMLButtonElement>(
      '[data-testid="confirm-delete-button"]'
    );
    if (confirmBtn) {
      await sleep(100);
      confirmBtn.click();
      // Wait for the dialog to actually close rather than a fixed timeout
      for (let j = 0; j < 30; j++) {
        await sleep(200);
        if (!document.querySelector('[data-testid="confirm-delete-button"]')) return true;
      }
      return true; // dialog timed out — assume success
    }
    await sleep(100);
  }
  console.log('[SecretDrop] Confirmation dialog did not appear');
  return false;
}

function trySubmit(nameInput: HTMLElement): boolean {
  const form = nameInput.closest<HTMLFormElement>('form');

  if (form) {
    const allButtons = Array.from(form.querySelectorAll<HTMLButtonElement>('button'));
    const addBtn =
      allButtons.find(b => b.textContent?.trim().toLowerCase().includes('add secret')) ??
      allButtons.find(b => b.type === 'submit' || b.getAttribute('data-type') === 'submit');

    if (addBtn) {
      addBtn.removeAttribute('disabled');
      addBtn.click();
      console.log('[SecretDrop] submitted via button click inside form:', addBtn.textContent?.trim());
      return true;
    }

    try {
      form.requestSubmit();
      console.log('[SecretDrop] submitted via form.requestSubmit()');
      return true;
    } catch {
      // fall through
    }
  }

  const allButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('button'));
  const addBtn = allButtons.find(b => b.textContent?.trim().toLowerCase().includes('add secret'));
  if (addBtn) {
    addBtn.removeAttribute('disabled');
    addBtn.click();
    console.log('[SecretDrop] submitted via page-wide button text match');
    return true;
  }

  console.log('[SecretDrop] no submit method worked');
  return false;
}
