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
    // Fallback (should never happen in a modern browser)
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
    console.log('[EnvSeeder] form fields not found', { nameInput, valueTextarea });
    return false;
  }

  // Fill name
  nameInput.focus();
  setNativeValue(nameInput, key);
  await sleep(150);

  // Fill value
  valueTextarea.focus();
  setNativeValue(valueTextarea, value);
  await sleep(300); // give React time to re-enable the submit button

  // Submit — find the form that owns the secret fields, then submit it
  return trySubmit(nameInput);
}

function trySubmit(nameInput: HTMLElement): boolean {
  // Find the form that contains the name input — avoids accidentally
  // submitting GitHub's search form or any other form on the page
  const form = nameInput.closest<HTMLFormElement>('form');

  if (form) {
    // Strategy 1: find "Add secret" button inside this specific form
    const allButtons = Array.from(form.querySelectorAll<HTMLButtonElement>('button'));
    const addBtn = allButtons.find(
      (b) => b.textContent?.trim().toLowerCase().includes('add secret')
    ) ?? allButtons.find(
      (b) => b.type === 'submit' || b.getAttribute('data-type') === 'submit'
    );

    if (addBtn) {
      addBtn.removeAttribute('disabled');
      addBtn.click();
      console.log('[EnvSeeder] submitted via button click inside form:', addBtn.textContent?.trim());
      return true;
    }

    // Strategy 2: requestSubmit() on the correct form
    try {
      form.requestSubmit();
      console.log('[EnvSeeder] submitted via form.requestSubmit()');
      return true;
    } catch {
      // fall through
    }
  }

  // Strategy 3: find "Add secret" button anywhere on the page by text
  const allButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('button'));
  const addBtn = allButtons.find(
    (b) => b.textContent?.trim().toLowerCase().includes('add secret')
  );
  if (addBtn) {
    addBtn.removeAttribute('disabled');
    addBtn.click();
    console.log('[EnvSeeder] submitted via page-wide button text match');
    return true;
  }

  console.log('[EnvSeeder] no submit method worked');
  return false;
}
