import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown } from 'lucide-react';
import { HERO_ASSETS } from '../data/monograph';

gsap.registerPlugin(ScrollTrigger);

interface HeroActProps {
  ready: boolean;
  onScrollDown: () => void;
}

export function HeroAct({ ready, onScrollDown }: HeroActProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const titleBackRef = useRef<HTMLDivElement | null>(null);
  const cutoutWrapRef = useRef<HTMLDivElement | null>(null);
  const cutoutImgRef = useRef<HTMLImageElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);

  // Entrance choreography runs right as preloader lifts
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      if (prefersReduced) {
        gsap.set(
          ['.hero-grid-lines span', '.hero-title-line', cutoutImgRef.current, '.hero-colophon-item'],
          { clearProps: 'all', opacity: 1 }
        );
        return;
      }

      if (!ready) {
        gsap.set('.hero-grid-lines span', { scaleY: 0, transformOrigin: 'top center' });
        gsap.set('.hero-title-line', { yPercent: 108, opacity: 0 });
        gsap.set(cutoutImgRef.current, { clipPath: 'inset(10% 0% 0% 0%)', scale: 1.07, opacity: 0 });
        gsap.set('.hero-colophon-item', { y: 14, opacity: 0 });
        return;
      }

      const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
      tl.fromTo(
        '.hero-grid-lines span',
        { scaleY: 0, transformOrigin: 'top center' },
        { scaleY: 1, duration: 1.05, stagger: 0.08, ease: 'power3.inOut' },
        0
      )
        .fromTo(
          '.hero-title-line',
          { yPercent: 108, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 1.15, stagger: 0.1, ease: 'power4.out' },
          0.12
        )
        .fromTo(
          cutoutImgRef.current,
          { clipPath: 'inset(10% 0% 0% 0%)', scale: 1.07, opacity: 0 },
          { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, opacity: 1, duration: 1.25, ease: 'power4.out' },
          0.18
        )
        .fromTo(
          '.hero-colophon-item',
          { y: 14, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.75, stagger: 0.08, ease: 'power3.out' },
          0.42
        );
    }, section);

    return () => ctx.revert();
  }, [ready]);

  // Scrubbed ScrollTrigger exit + desktop pointer depth
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const isDesktop = window.innerWidth >= 768;

    const ctx = gsap.context(() => {
      const exitTl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.35,
          invalidateOnRefresh: true,
        },
      });

      exitTl
        .to('.hero-surname', { xPercent: -14, ease: 'none' }, 0)
        .to('.hero-display-name', { xPercent: 12, ease: 'none' }, 0)
        .to(cutoutWrapRef.current, { yPercent: -8, scale: 1.06, ease: 'none' }, 0)
        .to(haloRef.current, { scale: 1.28, ease: 'none' }, 0);
    }, section);

    let cleanupPointer = () => {};
    if (isDesktop && cutoutWrapRef.current && titleBackRef.current) {
      const qCutX = gsap.quickTo(cutoutWrapRef.current, 'x', { duration: 0.95, ease: 'power3.out' });
      const qCutY = gsap.quickTo(cutoutWrapRef.current, 'y', { duration: 0.95, ease: 'power3.out' });
      const qTxtX = gsap.quickTo(titleBackRef.current, 'x', { duration: 1.15, ease: 'power3.out' });
      const qTxtY = gsap.quickTo(titleBackRef.current, 'y', { duration: 1.15, ease: 'power3.out' });

      const onMove = (e: PointerEvent) => {
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = (e.clientY / window.innerHeight) * 2 - 1;
        qCutX(nx * 16);
        qCutY(ny * 8);
        qTxtX(-nx * 24);
        qTxtY(-ny * 10);
      };

      section.addEventListener('pointermove', onMove, { passive: true });
      cleanupPointer = () => section.removeEventListener('pointermove', onMove);
    }

    return () => {
      cleanupPointer();
      ctx.revert();
    };
  }, []);

  return (
    <section id="hero" ref={sectionRef} className="hero-act">
      <div className="hero-grid-lines" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      {/* Central Layered Cutout + Monumental Typography */}
      <div className="hero-stage">
        <div ref={haloRef} className="hero-halo" aria-hidden="true" />

        <div ref={titleBackRef} className="hero-title-layer">
          <div className="vn-mask">
            <p className="hero-title-line hero-surname font-display">Tạ</p>
          </div>
          <div className="vn-mask">
            <h1 className="hero-title-line hero-display-name font-display">
              Phương <em>Anh</em>
            </h1>
          </div>
        </div>

        <div ref={cutoutWrapRef} className="hero-cutout-layer">
          <img
            ref={cutoutImgRef}
            src={HERO_ASSETS.cutout}
            alt="Tạ Phương Anh trong lễ phục tốt nghiệp Đại học Cần Thơ"
            className="hero-cutout-img"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = HERO_ASSETS.full;
            }}
          />
          <div className="hero-cutout-fade" aria-hidden="true" />
        </div>
      </div>

      {/* Minimal Bottom Row */}
      <div className="hero-bottom container">
        <span className="hero-colophon-item font-mono hero-bottom-meta">
          CTU · K48 · 2026
        </span>

        <button
          type="button"
          className="hero-colophon-item hero-scroll-btn"
          onClick={onScrollDown}
          aria-label="Cuộn xuống"
          title="Cuộn xuống"
        >
          <span className="hero-scroll-circle">
            <ArrowDown size={14} strokeWidth={1.6} />
          </span>
        </button>
      </div>
    </section>
  );
}
