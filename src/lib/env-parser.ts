/**
 * .env file parser — ported and extended from gh-secrets-upload.sh
 *
 * Handles:
 *  - KEY=value              plain values
 *  - KEY="value"            double-quoted values
 *  - KEY='value'            single-quoted values
 *  - KEY="line1\nline2"     multiline double-quoted values
 *  - # comments             skipped
 *  - empty lines            skipped
 *  - keys converted to UPPERCASE (GitHub requires this)
 */

import { validateSecretName } from './validator';
import type { EnvSecret, ParseResult, SkippedEntry } from '@/types';

export function parseEnvContent(content: string): ParseResult {
  const secrets: EnvSecret[] = [];
  const skipped: SkippedEntry[] = [];

  const lines = content.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    i++;

    // Skip empty lines and comments
    if (!line.trim() || line.trim().startsWith('#')) continue;

    // Match KEY=VALUE
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/);
    if (!match) {
      skipped.push({ line, reason: 'Not a valid KEY=VALUE line' });
      continue;
    }

    const rawKey = match[1];
    let value = match[2];
    const key = rawKey.toUpperCase();

    const validation = validateSecretName(key);
    if (!validation.valid) {
      skipped.push({ line, reason: validation.reason ?? 'Invalid secret name' });
      continue;
    }

    // Check for multiline double-quoted value: KEY="...\n...
    if (value.startsWith('"') && !isClosedDoubleQuote(value)) {
      // Accumulate lines until the closing quote
      let multiline = value.slice(1); // strip opening "
      let closed = false;

      while (i < lines.length) {
        const next = lines[i];
        i++;

        if (next.match(/^(.*)"[\s]*$/)) {
          // Closing quote found
          multiline += '\n' + next.replace(/^(.*)"[\s]*$/, '$1');
          closed = true;
          break;
        } else {
          multiline += '\n' + next;
        }
      }

      if (closed) {
        secrets.push({ key, value: multiline });
      } else {
        skipped.push({ line, reason: 'Unclosed multiline value' });
      }
      continue;
    }

    // Strip surrounding quotes (single or double)
    value = stripQuotes(value);

    secrets.push({ key, value });
  }

  return { secrets, skipped };
}

export function parseEnvFile(file: File): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      resolve(parseEnvContent(content));
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

// ---

function isClosedDoubleQuote(value: string): boolean {
  // Value starts with " — check if it also ends with "
  return value.startsWith('"') && value.length > 1 && /^"(.*)"[\s]*$/.test(value);
}

function stripQuotes(value: string): string {
  if (/^"(.*)"$/.test(value)) return value.slice(1, -1);
  if (/^'(.*)'$/.test(value)) return value.slice(1, -1);
  return value;
}
