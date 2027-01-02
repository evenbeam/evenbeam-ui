import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useKept } from './useKept';

describe('useKept', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('gives a half-filled form back after another page', () => {
    const first = renderHook(() => useKept('f', { name: '', size: '3' }));
    act(() => first.result.current[1]({ name: 'refund' }));
    first.unmount();
    expect(renderHook(() => useKept('f', { name: '', size: '3' })).result.current[0]).toEqual({ name: 'refund', size: '3' });
  });

  it('forgets it after the save, and keeps nothing without a key', () => {
    const { result, unmount } = renderHook(() => useKept('f', { name: '' }));
    act(() => result.current[1]({ name: 'a' }));
    act(() => result.current[2]());
    unmount();
    expect(renderHook(() => useKept('f', { name: '' })).result.current[0].name).toBe('');
    const other = renderHook(() => useKept(null, { name: '' }));
    act(() => other.result.current[1]({ name: 'b' }));
    expect(window.sessionStorage.length).toBe(0);
  });
});
