/**
 * Mask secret values for safe display in the UI.
 * Shows just enough to identify the value without revealing it.
 */

export function maskValue(value: string): string {
  if (!value) return '(empty)';
  if (value.length <= 4) return '****';
  const visible = Math.min(2, Math.floor(value.length * 0.1));
  return (
    value.slice(0, visible) +
    '*'.repeat(Math.max(value.length - visible * 2, 1)) +
    value.slice(-visible)
  );
}

export function maskSecrets<T extends { value: string }>(secrets: T[]): (T & { masked: string })[] {
  return secrets.map((s) => ({ ...s, masked: maskValue(s.value) }));
}
