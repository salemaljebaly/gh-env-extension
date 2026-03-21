/**
 * Secret name validation rules — mirrors the bash script logic.
 *
 * GitHub Actions secret names:
 *  - Must match [A-Z0-9_]+
 *  - Cannot start with GITHUB_ (reserved prefix)
 *  - Cannot be empty
 */

import type { ValidationResult } from '@/types';

export function validateSecretName(name: string): ValidationResult {
  if (!name || name.trim() === '') {
    return { valid: false, reason: 'Secret name cannot be empty' };
  }

  if (!/^[A-Z0-9_]+$/.test(name)) {
    return {
      valid: false,
      reason: 'Secret name must only contain uppercase letters, numbers, and underscores',
    };
  }

  if (name.startsWith('GITHUB_')) {
    return {
      valid: false,
      reason: "Secret names cannot start with 'GITHUB_' (reserved by GitHub)",
    };
  }

  return { valid: true };
}

