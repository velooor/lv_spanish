import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App.tsx';
import { ownsSwipe, swipeStep } from './swipe.ts';
import { fakeApi, fakePlatform, renderWith } from './testing/fakes.tsx';

const at = (x: number, y = 300, t = 0) => ({ x, y, t });

describe('swipeStep (user, 2026-12-15)', () => {
  it('turns a quick sideways swipe into a step: left = next, right = previous', () => {
    expect(swipeStep(at(300), at(150, 310, 200))).toBe(1);
    expect(swipeStep(at(100), at(260, 290, 200))).toBe(-1);
  });

  it('ignores taps, scrolling and slow drags', () => {
    expect(swipeStep(at(200), at(170))).toBe(0); // too short
    expect(swipeStep(at(200, 100), at(100, 300))).toBe(0); // mostly vertical
    expect(swipeStep(at(300), at(100, 300, 900))).toBe(0); // too slow
  });
});

describe('ownsSwipe', () => {
  it('leaves typing and dialogs alone', () => {
    const { container } = render(
      <div>
        <input aria-label="a" />
        <div role="dialog">
          <span>inside</span>
        </div>
        <p>text</p>
      </div>,
    );
    expect(ownsSwipe(screen.getByLabelText('a'))).toBe(true);
    expect(ownsSwipe(screen.getByText('inside'))).toBe(true);
    expect(ownsSwipe(screen.getByText('text'))).toBe(false);
    expect(ownsSwipe(container.ownerDocument)).toBe(false);
  });
});

const swipe = (fromX: number, toX: number) => {
  fireEvent.touchStart(document.body, { touches: [{ clientX: fromX, clientY: 300 }] });
  fireEvent.touchEnd(document.body, { changedTouches: [{ clientX: toX, clientY: 300 }] });
};

describe('swiping between screens', () => {
  it('moves along the nav in the Android app', async () => {
    window.location.hash = '#/stats';
    renderWith(<App />, fakeApi(), fakePlatform({ native: true }));
    await screen.findByRole('link', { name: /Материалы/ });
    act(() => {
      swipe(300, 100);
    });
    expect(window.location.hash).toBe('#/admin');
    act(() => {
      swipe(100, 300);
      swipe(100, 300);
    });
    expect(window.location.hash).toBe('#/train');
    // Nothing before the first screen.
    act(() => {
      swipe(100, 300);
    });
    expect(window.location.hash).toBe('#/train');
  });

  it('does nothing on the web', () => {
    window.location.hash = '#/stats';
    renderWith(<App />);
    act(() => {
      swipe(300, 100);
    });
    expect(window.location.hash).toBe('#/stats');
  });
});
