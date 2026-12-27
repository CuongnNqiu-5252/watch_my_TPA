import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { LookbookPhoto, OriginRect } from '../data/monograph';

interface LightboxModalProps {
  photos: LookbookPhoto[];
  currentIndex: number | null;
  originRect?: OriginRect;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

export function LightboxModal({
  photos,
  currentIndex,
  originRect,
  onClose,
  onChangeIndex,
}: LightboxModalProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const topbarRef = useRef<HTMLDivElement | null>(null);
  const captionRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const isClosingRef = useRef(false);
  const didOpenFlipRef = useRef(false);
  const navDirRef = useRef<1 | -1>(1);

  const isOpen = currentIndex !== null;
  const photo = currentIndex !== null ? photos[currentIndex] : null;

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    const overlay = overlayRef.current;
    const img = imgRef.current;
    const chrome = [topbarRef.current, captionRef.current].filter(Boolean);

    if (!overlay || !img) {
      isClosingRef.current = false;
      didOpenFlipRef.current = false;
      onClose();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        isClosingRef.current = false;
        didOpenFlipRef.current = false;
        onClose();
      },
    });
    tl.to(chrome, { opacity: 0, y: 8, duration: 0.2, ease: 'power2.in' }, 0)
      .to(img, { scale: 0.94, opacity: 0, duration: 0.28, ease: 'power2.in' }, 0)
      .to(overlay, { opacity: 0, duration: 0.28, ease: 'power2.in' }, 0);
  }, [onClose]);

  const handlePrev = useCallback(() => {
    if (currentIndex === null || isClosingRef.current) return;
    navDirRef.current = -1;
    onChangeIndex((currentIndex - 1 + photos.length) % photos.length);
  }, [currentIndex, photos.length, onChangeIndex]);

  const handleNext = useCallback(() => {
    if (currentIndex === null || isClosingRef.current) return;
    navDirRef.current = 1;
    onChangeIndex((currentIndex + 1) % photos.length);
  }, [currentIndex, photos.length, onChangeIndex]);

  // Reset FLIP state when modal closes
  useEffect(() => {
    if (!isOpen) {
      didOpenFlipRef.current = false;
      isClosingRef.current = false;
    }
  }, [isOpen]);

  // Seamless GSAP FLIP / Origin-Rect expansion on open & subtle cross-slide on next/prev
  useEffect(() => {
    if (!isOpen) return;
    const overlay = overlayRef.current;
    const img = imgRef.current;
    const chrome = [topbarRef.current, captionRef.current].filter(Boolean);
    if (!overlay || !img) return;

    let cancelled = false;

    const runOpenAnim = () => {
      if (cancelled) return;
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        gsap.set([overlay, img, ...chrome], { clearProps: 'transform,opacity', opacity: 1 });
        return;
      }

      gsap.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.42, ease: 'power2.out' });
      gsap.fromTo(
        chrome,
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.42, delay: 0.14, ease: 'power3.out' }
      );

      if (originRect && originRect.width > 4 && originRect.height > 4) {
        const target = img.getBoundingClientRect();
        if (target.width > 4 && target.height > 4) {
          const originCx = originRect.left + originRect.width * 0.5;
          const originCy = originRect.top + originRect.height * 0.5;
          const targetCx = target.left + target.width * 0.5;
          const targetCy = target.top + target.height * 0.5;
          const dx = originCx - targetCx;
          const dy = originCy - targetCy;
          const sx = originRect.width / target.width;
          const sy = originRect.height / target.height;

          gsap.fromTo(
            img,
            { x: dx, y: dy, scaleX: sx, scaleY: sy, opacity: 0.85 },
            {
              x: 0,
              y: 0,
              scaleX: 1,
              scaleY: 1,
              opacity: 1,
              duration: 0.62,
              ease: 'power4.inOut',
              clearProps: 'transform',
            }
          );
          return;
        }
      }

      gsap.fromTo(
        img,
        { y: 20, scale: 0.94, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.48, ease: 'power3.out', clearProps: 'transform' }
      );
    };

    if (!didOpenFlipRef.current) {
      didOpenFlipRef.current = true;
      if (img.complete && img.naturalWidth > 0) {
        requestAnimationFrame(runOpenAnim);
      } else {
        gsap.set([overlay, img, ...chrome], { opacity: 0 });
        const onLoad = () => requestAnimationFrame(runOpenAnim);
        img.addEventListener('load', onLoad, { once: true });
        const safety = window.setTimeout(runOpenAnim, 180);
        return () => {
          cancelled = true;
          img.removeEventListener('load', onLoad);
          window.clearTimeout(safety);
        };
      }
    } else {
      // Cross-slide animation when navigating next/prev
      gsap.fromTo(
        img,
        { x: navDirRef.current * 24, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.35, ease: 'power3.out', overwrite: true, clearProps: 'x' }
      );
      gsap.fromTo(
        captionRef.current,
        { y: 8, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.32, ease: 'power3.out', overwrite: true }
      );
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, currentIndex, originRect]);

  // Body lock + keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, handleClose, handleNext, handlePrev]);

  if (!isOpen || !photo || currentIndex === null) return null;

  return (
    <div
      ref={overlayRef}
      className="lightbox-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Ảnh ${photo.indexLabel}: ${photo.title}`}
      onClick={handleClose}
    >
      <div
        className="lightbox-shell"
        onClick={(e) => e.stopPropagation()}
        data-lenis-prevent
      >
        <div ref={topbarRef} className="lightbox-topbar">
          <div className="lightbox-top-meta">
            <span className="font-mono">
              {photo.indexLabel} / {String(photos.length).padStart(2, '0')}
            </span>
            <span className="lightbox-dot" aria-hidden="true">
              ·
            </span>
            <span className="font-mono">{photo.chapter}</span>
          </div>

          <button
            type="button"
            className="lightbox-icon-btn"
            onClick={handleClose}
            aria-label="Đóng trình xem ảnh"
          >
            <X size={20} strokeWidth={1.5} />
          </button>
        </div>

        <div className="lightbox-stage">
          <button
            type="button"
            className="lightbox-nav-btn lightbox-nav-prev"
            onClick={handlePrev}
            aria-label="Ảnh trước"
          >
            <ChevronLeft size={22} strokeWidth={1.5} />
          </button>

          <img
            ref={imgRef}
            src={photo.src}
            alt={photo.title}
            className="lightbox-img"
            style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
          />

          <button
            type="button"
            className="lightbox-nav-btn lightbox-nav-next"
            onClick={handleNext}
            aria-label="Ảnh kế tiếp"
          >
            <ChevronRight size={22} strokeWidth={1.5} />
          </button>
        </div>

        <div ref={captionRef} className="lightbox-caption">
          <div>
            <h3 className="font-display lightbox-title">{photo.title}</h3>
            <p className="lightbox-subtitle">{photo.subtitle}</p>
          </div>
          <span className="font-mono lightbox-loc">{photo.location}</span>
        </div>
      </div>
    </div>
  );
}
