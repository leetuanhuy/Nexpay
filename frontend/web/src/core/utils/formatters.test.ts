import { describe, it, expect } from 'vitest';
import { CurrencyFormatter, DateFormatter } from './formatters';

describe('CurrencyFormatter', () => {
  it('formats VND currency with vi-VN locale', () => {
    const formatted = CurrencyFormatter.formatVND(1500000);
    expect(formatted).toContain('1.500.000');
  });

  it('defaults to 0 VND when omitted', () => {
    const formatted = CurrencyFormatter.formatVND();
    expect(formatted).toContain('0');
  });
});

describe('DateFormatter', () => {
  it('returns empty string for missing input', () => {
    expect(DateFormatter.formatDateTime(undefined)).toBe('');
    expect(DateFormatter.formatRelative('')).toBe('');
  });

  it('formats relative time as Just now or minutes ago', () => {
    const justNow = new Date(Date.now() - 10_000).toISOString();
    expect(DateFormatter.formatRelative(justNow)).toBe('Just now');

    const tenMinsAgo = new Date(Date.now() - 10 * 60_000).toISOString();
    expect(DateFormatter.formatRelative(tenMinsAgo)).toBe('10m ago');
  });
});
