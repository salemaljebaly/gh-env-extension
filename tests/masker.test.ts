import { describe, it, expect } from 'vitest';
import { maskValue, maskSecrets } from '@/lib/masker';

describe('maskValue', () => {
  it('returns (empty) for falsy values', () => {
    expect(maskValue('')).toBe('(empty)');
  });

  it('returns **** for short values', () => {
    expect(maskValue('ab')).toBe('****');
    expect(maskValue('abcd')).toBe('****');
  });

  it('partially masks longer values', () => {
    const masked = maskValue('mysecretvalue123');
    expect(masked).not.toBe('mysecretvalue115');
    expect(masked.includes('*')).toBe(true);
    expect(masked.length).toBe('mysecretvalue115'.length);
  });
});

describe('maskSecrets', () => {
  it('adds masked field to each secret', () => {
    const result = maskSecrets([{ value: 'abc' }, { value: 'longersecretvalue' }]);
    expect(result).toHaveLength(2);
    expect(result[0].masked).toBe('****');
    expect(result[1].masked).toContain('*');
  });
});
