import { describe, it, expect } from 'vitest';
import { parseEnvContent } from '@/lib/env-parser';

describe('parseEnvContent', () => {
  it('parses simple KEY=VALUE pairs', () => {
    const result = parseEnvContent('DB_HOST=localhost\nDB_PORT=5432');
    expect(result.secrets).toEqual([
      { key: 'DB_HOST', value: 'localhost' },
      { key: 'DB_PORT', value: '5432' },
    ]);
    expect(result.skipped).toHaveLength(0);
  });

  it('converts keys to uppercase', () => {
    const result = parseEnvContent('api_key=secret123');
    expect(result.secrets[0].key).toBe('API_KEY');
  });

  it('strips double quotes', () => {
    const result = parseEnvContent('SECRET="my value"');
    expect(result.secrets[0].value).toBe('my value');
  });

  it('strips single quotes', () => {
    const result = parseEnvContent("SECRET='my value'");
    expect(result.secrets[0].value).toBe('my value');
  });

  it('skips comments and empty lines', () => {
    const result = parseEnvContent('# comment\n\nKEY=value\n  \n# another');
    expect(result.secrets).toHaveLength(1);
    expect(result.secrets[0].key).toBe('KEY');
  });

  it('skips invalid lines', () => {
    const result = parseEnvContent('not a valid line\nKEY=value');
    expect(result.secrets).toHaveLength(1);
    expect(result.skipped).toHaveLength(1);
  });

  it('handles multiline double-quoted values', () => {
    const result = parseEnvContent('CERT="line1\nline2\nline3"');
    expect(result.secrets[0].value).toBe('line1\nline2\nline3');
  });

  it('skips GITHUB_ prefixed keys', () => {
    const result = parseEnvContent('GITHUB_TOKEN=abc\nMY_KEY=def');
    expect(result.secrets).toHaveLength(1);
    expect(result.secrets[0].key).toBe('MY_KEY');
    expect(result.skipped).toHaveLength(1);
  });
});
