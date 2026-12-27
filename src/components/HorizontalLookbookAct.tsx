import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight } from 'lucide-react';
import type { LookbookPhoto, OriginRect } from '../data/monograph';
import {
  WebGLLookbookCanvas,
  type WebGLLookbookCanvasHandle,
} from '../webgl/WebGLLookbookCanvas';

gsap.registerPlugin(ScrollTrigger);

interface HorizontalLookbookActProps {
  photos: LookbookPhoto[];
  onOpenLightbox: (index: number, originRect?: OriginRect) => void;
  onScrollToPos: (y: number) => void;
}

export function HorizontalLookbookAct({
  photos,
  onOpenLightbox,
  onScrollToPos,
}: HorizontalLookbookActProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const arcCanvasRef = useRef<WebGLLookbookCanvasHandle | null>(null);
  const stRef = useRef<ScrollTrigger | null>(null);
  const progressRef = useRef(0);
  const moodColorRef = useRef(photos[0]?.moodBg ?? '#F7EFE1');

  const moodBgRef = useRef<HTMLDivElement | null>(null);
  const moodGlowRef = useRef<HTMLDivElement | null>(null);
  const ghostParallaxRef = useRef<HTMLDivElement | null>(null);
  const ghostTitleRef = useRef<HTMLSpanElement | null>(null);
  const ghostNumRef = useRef<HTMLSpanElement | null>(null);
  const counterNumRef = useRef<HTMLSpanElement | null>(null);
  const lockupRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const mobileImgRefs = useRef<(HTMLImageElement | null)[]>([]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredArcIndex, setHoveredArcIndex] = useState<number | null>(null);
  const [isSimpleMode, setIsSimpleMode] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < 768 ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMode = () => {
      setIsSimpleMode(window.innerWidth < 768 || mqReduced.matches);
    };
    window.addEventListener('resize', updateMode);
    mqReduced.addEventListener('change', updateMode);
    return () => {
      window.removeEventListener('resize', updateMode);
      mqReduced.removeEventListener('change', updateMode);
    };
  }, []);

  const currentPhoto = photos[activeIndex] ?? photos[0];

  // Scroll smoothly along the pinned 3D arc timeline to any target photo index
  const scrollToIndex = useCallback(
    (targetIdx: number) => {
      const st = stRef.current;
      if (!st || photos.length <= 1) return;
      const clamped = Math.max(0, Math.min(photos.length - 1, targetIdx));
      const y = st.start + (clamped / (photos.length - 1)) * (st.end - st.start);
      onScrollToPos(y);
    },
    [onScrollToPos, photos.length]
  );

  // Sync Layer 1 Mood Backdrop, Layer 2 Ghost Serif Watermark, and Layer 4 Odometer on activeIndex change
  useEffect(() => {
    if (!currentPhoto) return;
    moodColorRef.current = currentPhoto.moodBg;

    if (moodBgRef.current) {
      gsap.to(moodBgRef.current, {
        backgroundColor: currentPhoto.moodBg,
        duration: 0.9,
        ease: 'power2.out',
        overwrite: true,
      });
    }
    if (moodGlowRef.current) {
      gsap.to(moodGlowRef.current, {
        backgroundColor: currentPhoto.moodGlow,
        duration: 0.9,
        ease: 'power2.out',
        overwrite: true,
      });
    }

    if (isSimpleMode) return;

    if (ghostTitleRef.current && ghostNumRef.current) {
      gsap.fromTo(
        [ghostTitleRef.current, ghostNumRef.current],
        { yPercent: 40, opacity: 0 },
        { yPercent: 0, opacity: 0.11, duration: 0.72, ease: 'power3.out', overwrite: true }
      );
    }
    if (counterNumRef.current) {
      gsap.fromTo(
        counterNumRef.current,
        { y: 14, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out', overwrite: true }
      );
    }
    if (lockupRef.current) {
      gsap.fromTo(
        lockupRef.current,
        { y: 8, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.42, ease: 'power3.out', overwrite: true }
      );
    }
  }, [activeIndex, currentPhoto, isSimpleMode]);

  // Desktop pinned ScrollTrigger drives continuous 3D arc progress (0..N-1)
  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;

    const mm = gsap.matchMedia();
    let refreshRaf = 0;

    mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
      const qGhostX = ghostParallaxRef.current
        ? gsap.quickTo(ghostParallaxRef.current, 'xPercent', {
            duration: 0.85,
            ease: 'power3.out',
          })
        : null;

      const st = ScrollTrigger.create({
        trigger: stage,
        start: 'top top',
        end: '+=380%',
        pin: true,
        scrub: 0.45,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const cont = self.progress * Math.max(0, photos.length - 1);
          progressRef.current = cont;

          if (progressBarRef.current) {
            progressBarRef.current.style.transform = `scaleX(${self.progress})`;
          }
          qGhostX?.(5 - self.progress * 10);

          const nextIdx = Math.max(0, Math.min(photos.length - 1, Math.round(cont)));
          setActiveIndex((prev) => (prev === nextIdx ? prev : nextIdx));
        },
      });
      stRef.current = st;

      refreshRaf = requestAnimationFrame(() => ScrollTrigger.refresh());
    });

    mm.add('(max-width: 767px), (prefers-reduced-motion: reduce)', () => {
      stRef.current = null;
      gsap.utils.toArray<HTMLElement>('.lookbook-mobile-card', section).forEach((card) => {
        gsap.from(card, {
          y: 28,
          opacity: 0,
          duration: 0.75,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: card,
            start: 'top 86%',
            once: true,
          },
        });
      });
    });

    return () => {
      cancelAnimationFrame(refreshRaf);
      stRef.current = null;
      mm.revert();
    };
  }, [photos.length]);

  const handleOpenActive = useCallback(() => {
    const rect = arcCanvasRef.current?.getActiveRect();
    onOpenLightbox(activeIndex, rect);
  }, [activeIndex, onOpenLightbox]);

  const handleOpenMobileCard = (idx: number) => {
    const imgEl = mobileImgRefs.current[idx];
    if (imgEl) {
      const r = imgEl.getBoundingClientRect();
      onOpenLightbox(idx, { left: r.left, top: r.top, width: r.width, height: r.height });
    } else {
      onOpenLightbox(idx);
    }
  };

  return (
    <section id="gallery" ref={sectionRef} className="lookbook-act">
      <div ref={stageRef} className={`lookbook-stage ${isSimpleMode ? 'is-simple' : ''}`}>
        {/* Layer 1 (z-index: 2) — Dynamic Chromatic Mood Backdrop */}
        <div
          ref={moodBgRef}
          className="lookbook-mood-bg"
          style={{ backgroundColor: currentPhoto.moodBg }}
          aria-hidden="true"
        >
          <div
            ref={moodGlowRef}
            className="lookbook-mood-glow"
            style={{ backgroundColor: currentPhoto.moodGlow }}
          />
        </div>

        {/* Desktop 3D Curved Arc Exhibition */}
        {!isSimpleMode ? (
          <>
            {/* Layer 2 (z-index: 6) — Monumental Ghost Serif Watermark */}
            <div className="lookbook-ghost-layer" aria-hidden="true">
              <div ref={ghostParallaxRef} className="lookbook-ghost-parallax">
                <span ref={ghostNumRef} className="lookbook-ghost-num font-display">
                  {currentPhoto.indexLabel}
                </span>
                <span ref={ghostTitleRef} className="lookbook-ghost-title font-display">
                  {currentPhoto.title}
                </span>
              </div>
            </div>

            {/* Layer 3 (z-index: 12) — Interactive Three.js 3D Curved Arc Canvas */}
            <WebGLLookbookCanvas
              ref={arcCanvasRef}
              photos={photos}
              progressRef={progressRef}
              moodColorRef={moodColorRef}
              onSelectSideCard={scrollToIndex}
              onOpenActivePhoto={(idx, rect) => onOpenLightbox(idx, rect)}
              onHoverChange={setHoveredArcIndex}
            />

            {/* Layer 4 (z-index: 22) — Minimal Editorial Chrome & Film-Strip Mini-Map */}
            <div className="lookbook-chrome">
              <div className="lookbook-chrome-top">
                <span className="font-mono lookbook-counter">
                  <span className="lookbook-counter-slot">
                    <span ref={counterNumRef} className="lookbook-counter-num">
                      {currentPhoto.indexLabel}
                    </span>
                  </span>
                  <span> / {String(photos.length).padStart(2, '0')}</span>
                </span>
              </div>

              <div className="lookbook-chrome-bottom">
                <div ref={lockupRef} className="lookbook-active-lockup">
                  <span className="font-mono lookbook-active-num">{currentPhoto.indexLabel}</span>
                  <span className="lookbook-active-sep" aria-hidden="true">
                    ·
                  </span>
                  <h3 className="lookbook-active-title font-display">{currentPhoto.title}</h3>
                  <button
                    type="button"
                    className="lookbook-zoom-btn"
                    onClick={handleOpenActive}
                    aria-label="Phóng to ảnh"
                    title="Phóng to ảnh"
                  >
                    <ArrowUpRight size={14} strokeWidth={1.6} />
                  </button>
                </div>

                {/* Interactive 10-Frame Film-Strip Mini-Map */}
                <nav className="lookbook-filmstrip" aria-label="Chọn nhanh khung ảnh">
                  {photos.map((photo, idx) => {
                    const isActive = idx === activeIndex;
                    const isHovered = idx === hoveredArcIndex && !isActive;
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => scrollToIndex(idx)}
                        className={`lookbook-thumb ${isActive ? 'is-active' : ''} ${
                          isHovered ? 'is-hovered' : ''
                        }`}
                        aria-label={`Chuyển đến ảnh ${photo.indexLabel}: ${photo.title}`}
                        aria-current={isActive ? 'true' : undefined}
                      >
                        <img
                          src={photo.src}
                          alt=""
                          loading="lazy"
                          style={{ objectPosition: photo.objectPosition || '50% 22%' }}
                        />
                      </button>
                    );
                  })}
                </nav>

                <div className="lookbook-progress-track">
                  <div ref={progressBarRef} className="lookbook-progress-fill" />
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Mobile & Reduced-Motion Clean Vertical Stream */
          <div className="lookbook-mobile-stream">
            {photos.map((photo, idx) => (
              <article
                key={photo.id}
                className="lookbook-mobile-card"
                onClick={() => handleOpenMobileCard(idx)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenMobileCard(idx);
                  }
                }}
                aria-label={`Xem toàn màn hình ảnh ${photo.indexLabel}: ${photo.title}`}
              >
                <div
                  className="lookbook-mobile-media"
                  style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
                >
                  <img
                    ref={(el) => {
                      mobileImgRefs.current[idx] = el;
                    }}
                    src={photo.src}
                    alt={photo.title}
                    loading={idx < 3 ? 'eager' : 'lazy'}
                    style={{ objectPosition: photo.objectPosition || '50% 22%' }}
                  />
                  <span className="lookbook-expand-badge" aria-hidden="true">
                    <ArrowUpRight size={15} strokeWidth={1.6} />
                  </span>
                </div>
                <div className="lookbook-card-meta">
                  <span className="font-mono lookbook-card-num">{photo.indexLabel}</span>
                  <h3 className="lookbook-card-title font-display">{photo.title}</h3>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
