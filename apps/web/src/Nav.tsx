/** The floating glass nav (DESIGN.md): one highlight glides to the chosen screen. */
import { useLayoutEffect, useRef } from 'react';

interface Item {
  id: string;
  label: string;
  icon: string;
}

export const Nav = ({ items, current }: { items: readonly Item[]; current: string }) => {
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = nav.current;
    if (!el) return;
    const place = () => {
      const link = el.querySelector<HTMLElement>('[aria-current="page"]');
      if (!link) return;
      el.style.setProperty('--glide-x', `${String(link.offsetLeft)}px`);
      el.style.setProperty('--glide-w', `${String(link.offsetWidth)}px`);
    };
    place();
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
    };
  }, [current]);
  return (
    <nav ref={nav} className="nav" aria-label="Разделы">
      <span className="nav-glide" aria-hidden="true" />
      {items.map((s) => (
        <a
          key={s.id}
          href={`#/${s.id}`}
          className="tab"
          aria-current={current === s.id ? 'page' : undefined}
        >
          <span className="tab-icon" aria-hidden="true">
            {s.icon}
          </span>
          <span className="tab-label">{s.label}</span>
        </a>
      ))}
    </nav>
  );
};
