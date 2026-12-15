import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import stars from '../public/bg-stars.svg?raw';
import { Nav } from './Nav.tsx';
import { Runway } from './screens/Runway.tsx';
import icon from '../public/icon.svg?raw';
import indexHtml from '../index.html?raw';
import polishIcon from '../public/pl/icon.svg?raw';
import privacy from '../public/privacy.html?raw';
import css from './styles.css?raw';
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

  it('follows the tabs when they change size or number (user, 2026-12-15)', () => {
    // A learner's menu becomes an admin's (one more tab) and the font loads late: the highlight
    // must move with the tab, not stay where it was measured at the switch.
    const watched: ResizeObserverCallback[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          watched.push(cb);
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    const left = vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(200);
    const three = [
      { id: 'train', label: 'Учить', icon: '✦' },
      { id: 'settings', label: 'Настройки', icon: '⚙' },
    ];
    const { rerender } = render(<Nav items={three} current="settings" />);
    const nav = screen.getByRole('navigation', { name: 'Разделы' });
    expect(nav.style.getPropertyValue('--glide-x')).toBe('200px');
    // One more tab: measured again.
    left.mockReturnValue(150);
    rerender(
      <Nav
        items={[three[0]!, { id: 'admin', label: 'Материалы', icon: '＋' }, three[1]!]}
        current="settings"
      />,
    );
    expect(nav.style.getPropertyValue('--glide-x')).toBe('150px');
    // The tab resizes (font loaded): measured again.
    left.mockReturnValue(160);
    for (const cb of watched) cb([], {} as ResizeObserver);
    expect(nav.style.getPropertyValue('--glide-x')).toBe('160px');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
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

describe('background (DESIGN.md, user 2026-12-14)', () => {
  it("names the instance in index.html and draws the Polish icon as the Spanish one's twin", () => {
    // vite.config.ts fills these in from src/instances.ts (ADR 0003).
    for (const slot of ['%INSTANCE_ID%', '%INSTANCE_TITLE%', '%INSTANCE_ICON%'])
      expect(indexHtml).toContain(slot);
    // The same ring of 12 big gold stars and scale; the Polish disc is white over red.
    expect(polishIcon.match(/<polygon points="[\d., ]+"\/>/g)).toHaveLength(12);
    expect(polishIcon).toContain('scale(1.165)');
    expect(polishIcon).toContain('fill="#dc143c"');
  });

  it("shows Google's button without a white box on the dark page (user, 2026-12-15)", () => {
    // The button is an iframe with a light page; a different color-scheme makes its backdrop opaque.
    const rule = /\.google-button \{[^}]*\}/.exec(css)?.[0] ?? '';
    expect(rule).toContain('color-scheme: light');
  });

  it('has the privacy policy Google needs to publish sign-in (R17)', () => {
    // Served at /privacy.html (the link in the Google sign-in branding, OPEN_QUESTIONS Q9).
    for (const text of ['Политика конфиденциальности', 'Privacy policy', 'Google', 'Cloudflare'])
      expect(privacy).toContain(text);
    expect(privacy).toContain('github.com/velooor/lv_spanish/issues');
  });

  it('draws the icon with big stars (user, 2026-12-14)', () => {
    const top = /points="256\.0,(\d+\.\d)[^"]*256\.0,(\d+\.\d)/.exec(icon);
    // The top star: tip to inner point spans the outer radius (34) minus the inner offset.
    expect(Number(top?.[2]) - Number(top?.[1])).toBeGreaterThan(40);
  });

  it('shows the title big (user, 2026-12-14)', () => {
    const brand = (/\.brand \{[^}]*\}/.exec(css)?.[0] ?? '').replace(/\s+/g, ' ');
    expect(brand).toContain('font: 800 min(clamp(1.6rem, 6.5vw, 2.2rem), 9vw) var(--font-display)');
  });

  it('fits the screen when the phone has a big text or display size (user, 2026-12-15)', () => {
    const rule = (sel: string) =>
      (
        new RegExp(`(?:^|\\n)${sel.replace(/[.*+?^${}()|[\]\\>]/g, '\\$&')} \\{[^}]*\\}`).exec(
          css,
        )?.[0] ?? ''
      ).replace(/\s+/g, ' ');
    // The menu: never wider than the screen; its tabs share the width in equal columns.
    expect(rule('.nav')).toContain('width: min(23rem, calc(100vw - 1rem))');
    expect(rule('.nav')).toContain('grid-auto-columns: minmax(0, 1fr)');
    // Labels grow with the text size up to what four of them fit; "…" only as a last resort.
    expect(rule('.tab')).toContain('font-size: min(0.75rem, 3.3vw)');
    expect(rule('.tab-label')).toContain('text-overflow: ellipsis');
    // Big text is capped by the screen width.
    for (const sel of ['.word', '.sign-in h1', '.hero-number'])
      expect(rule(sel)).toMatch(/font: \d+ min\(/);
    // A growing button takes a line of its own instead of squeezing under its text.
    expect(rule('.row > .btn.grow')).toContain('min-width: auto');
    // Figures wrap.
    expect(rule('.facts')).toContain('flex-wrap: wrap');
  });

  it('labels every menu tab in its own element (for the ellipsis)', () => {
    const { container } = render(
      <Nav
        items={[
          { id: 'train', label: 'Учить', icon: '✦' },
          { id: 'settings', label: 'Настройки', icon: '⚙' },
        ]}
        current="train"
      />,
    );
    expect(container.querySelectorAll('.tab .tab-label')).toHaveLength(
      container.querySelectorAll('.tab').length,
    );
  });

  it('layers a dark filter over the EU star ring and the Spanish flag', () => {
    // Whitespace collapsed: Prettier may wrap the layers anywhere.
    const layer = (/body::before \{[^}]*\}/.exec(css)?.[0] ?? '').replace(/\s+/g, ' ');
    expect(layer).toContain('position: fixed');
    expect(layer.indexOf('rgb(7 10 18 / 0.86)')).toBeLessThan(
      layer.indexOf("url('/bg-stars.svg')"),
    );
    // Top first: dark filter, stars, EU blue fading to the left, the flag photo.
    expect(layer.indexOf("url('/bg-stars.svg')")).toBeLessThan(layer.indexOf('#003399'));
    expect(layer.indexOf('#003399')).toBeLessThan(layer.indexOf('var(--flag)'));
    // The flag layer is the instance's (ADR 0003): Spain's photo by default, Poland's in Krok po kroku.
    expect(css).toContain("--flag: url('/bg-flag.avif') 12% center / cover no-repeat #3a0a10;");
    const polish = /:root\[data-instance='polish'\] \{[^}]*\}/.exec(css)?.[0] ?? '';
    expect(polish).toContain("url('/pl/bg-flag.avif')");
    expect(stars.match(/<polygon/g)).toHaveLength(12);
    // A big ring, at least four stars near the right edge (user, 2026-12-14): its centre sits 0.4
    // radius past the right edge, at 40 % of the height (size = ring / 0.38).
    expect(layer).toContain('--ring: min(65vh, 90vw)');
    expect(layer).toContain(
      'right calc(var(--ring) * -1.716) top calc(40vh - var(--ring) * 1.316)',
    );
    expect(layer).toContain('calc(var(--ring) * 2.632) auto');
    expect(stars).toContain('viewBox="0 0 1000 1000"');
  });
});
