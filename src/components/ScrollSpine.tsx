import { useEffect, useRef, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import gsap from 'gsap';
import type { ScrollState } from '../hooks/useSmoothScroll';

gsap.registerPlugin(ScrollTrigger);

interface ScrollSpineProps {
  isDarkSection: boolean;
  scrollRef: React.MutableRefObject<ScrollState>;
  onNavigate: (selector: string) => void;
}

const CHAPTERS = [
  { href: '#hero', label: 'Mở đầu' },
  { href: '#story', label: 'Hành trình' },
  { href: '#stole', label: 'Dải băng' },
  { href: '#gallery', label: 'Bộ ảnh' },
  { href: '#finale', label: 'Chúc mừng' },
  { href: '#wishes', label: 'Lưu bút' },
] as const;

export function ScrollSpine({ isDarkSection, scrollRef, onNavigate }: ScrollSpineProps) {
  const fillRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  // Lightweight ScrollTrigger tracking for each chapter marker
  useEffect(() => {
    const triggers = CHAPTERS.map((chap, idx) => {
      const el = document.querySelector(chap.href);
      if (!el) return null;
      return ScrollTrigger.create({
        trigger: el,
        start: 'top 50%',
        end: 'bottom 50%',
        onEnter: () => setActiveIdx(idx),
        onEnterBack: () => setActiveIdx(idx),
      });
    });

    return () => {
      triggers.forEach((t) => t?.kill());
    };
  }, []);

  // Zero-rerender live fill along 1px hairline track via gsap.ticker
  useEffect(() => {
    const tick = () => {
      if (fillRef.current) {
        const p = Math.max(0, Math.min(1, scrollRef.current.progress));
        fillRef.current.style.transform = `scaleY(${p})`;
      }
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
    };
  }, [scrollRef]);

  return (
    <nav
      className={`scroll-spine ${isDarkSection ? 'is-dark' : ''}`}
      aria-label="Điều hướng chương"
    >
      <div className="scroll-spine-track" aria-hidden="true">
        <div ref={fillRef} className="scroll-spine-fill" />
      </div>

      <ul className="scroll-spine-markers">
        {CHAPTERS.map((chap, idx) => {
          const isActive = idx === activeIdx;
          return (
            <li key={chap.href}>
              <button
                type="button"
                className={`scroll-spine-dot ${isActive ? 'is-active' : ''}`}
                onClick={() => onNavigate(chap.href)}
                aria-label={chap.label}
                title={chap.label}
                aria-current={isActive ? 'true' : undefined}
              />
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
