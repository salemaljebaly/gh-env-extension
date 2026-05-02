import { describe, it, expect } from 'vitest';
import { validateSecretName } from '@/lib/validator';

describe('validateSecretName', () => {
  it('accepts valid secret names', () => {
    expect(validateSecretName('MY_SECRET')).toEqual({ valid: true });
    expect(validateSecretName('API_KEY_123')).toEqual({ valid: true });
    expect(validateSecretName('A')).toEqual({ valid: true });
  });

  it('rejects empty names', () => {
    expect(validateSecretName('')).toMatchObject({ valid: false });
    expect(validateSecretName('  ')).toMatchObject({ valid: false });
  });

  it('rejects names with invalid characters', () => {
    expect(validateSecretName('my-secret')).toMatchObject({ valid: false });
    expect(validateSecretName('has space')).toMatchObject({ valid: false });
    expect(validateSecretName('lower')).toMatchObject({ valid: false });
  });

  it('rejects GITHUB_ prefix', () => {
    expect(validateSecretName('GITHUB_TOKEN')).toMatchObject({ valid: false });
    expect(validateSecretName('GITHUB_')).toMatchObject({ valid: false });
  });
});
