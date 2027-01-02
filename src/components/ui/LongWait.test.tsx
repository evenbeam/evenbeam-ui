import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LongWait } from './LongWait';

describe('LongWait', () => {
  afterEach(() => vi.useRealTimers());

  it('tells after some seconds that the model is loading', () => {
    vi.useFakeTimers();
    render(<LongWait />);
    expect(screen.getByRole('status')).toHaveTextContent('Waiting for the answer');
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole('status')).toHaveTextContent('The model is loading.');
  });
});
