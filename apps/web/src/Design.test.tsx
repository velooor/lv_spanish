import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Nav } from './Nav.tsx';
import { Runway } from './screens/Runway.tsx';
import { useCountUp } from './useCountUp.ts';

describe('Runway (DESIGN.md)', () => {
  it('lights answered exercises and marks the current one', () => {
    const { container } = render(<Runway total={4} index={2} marks={['ok', 'bad']} />);
    const marks = [...container.querySelectorAll('.mark')].map((m) => m.className.trim());
    expect(marks).toEqual(['mark ok', 'mark bad', 'mark now', 'mark']);
    expect(screen.getByRole('progressbar', { name: 'Занятие' })).toHaveAttribute(
      'aria-valuenow',
      '2',
    );
    expect(screen.getByText('3/4')).toBeInTheDocument();
  });

  it('never counts past the end', () => {
    render(<Runway total={2} index={2} marks={['ok', 'seen']} />);
    expect(screen.getByText('2/2')).toBeInTheDocument();
  });
});

describe('Nav (DESIGN.md)', () => {
  it('moves the highlight to the chosen screen', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(80);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(70);
    const items = [
      { id: 'train', label: 'Учить', icon: '✦' },
      { id: 'stats', label: 'Прогресс', icon: '◔' },
    ];
    render(<Nav items={items} current="stats" />);
    const nav = screen.getByRole('navigation', { name: 'Разделы' });
    expect(nav.style.getPropertyValue('--glide-x')).toBe('80px');
    expect(nav.style.getPropertyValue('--glide-w')).toBe('70px');
    expect(screen.getByRole('link', { name: /Прогресс/ })).toHaveAttribute('aria-current', 'page');
    vi.restoreAllMocks();
  });
});

describe('useCountUp', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the value at once when motion is reduced (or unknown)', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { result } = renderHook(() => useCountUp(42));
    expect(result.current).toBe(42);
  });

  it('counts up from 0 to the value', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    const start = performance.now();
    const { result } = renderHook(() => useCountUp(10, 100));
    expect(result.current).toBe(0);
    act(() => frames.shift()?.(start + 50));
    expect(result.current).toBeGreaterThan(0);
    expect(result.current).toBeLessThan(10);
    act(() => frames.shift()?.(start + 1000));
    expect(result.current).toBe(10);
    expect(frames).toHaveLength(0);
  });
});
