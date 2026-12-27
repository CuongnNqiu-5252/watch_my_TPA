import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { HERO_ASSETS, DEPTH_SCENES, SUBJECT_INFO } from '../data/monograph';

interface PreloaderProps {
  onComplete: () => void;
}

export function Preloader({ onComplete }: PreloaderProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLSpanElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const criticalUrls = [
      HERO_ASSETS.cutout,
      HERO_ASSETS.full,
      DEPTH_SCENES[0].cutoutSrc,
      DEPTH_SCENES[0].bgSrc,
    ];

    let loaded = 0;
    const total = criticalUrls.length + 1; // +1 for document.fonts.ready
    let finished = false;
    const progObj = { val: 0 };

    const updateUI = (pct: number) => {
      gsap.to(progObj, {
        val: pct,
        duration: 0.35,
        ease: 'power2.out',
        onUpdate: () => {
          if (progressRef.current) {
            progressRef.current.textContent = String(Math.round(progObj.val)).padStart(2, '0');
          }
          if (barRef.current) {
            barRef.current.style.transform = `scaleX(${progObj.val / 100})`;
          }
        },
      });
    };

    const launchExit = () => {
      if (finished) return;
      finished = true;
      updateUI(100);
      gsap.delayedCall(0.28, () => {
        if (!rootRef.current) {
          setDone(true);
          onComplete();
          return;
        }
        const tl = gsap.timeline({
          onComplete: () => {
            setDone(true);
            onComplete();
          },
        });
        tl.to('.preloader-inner', {
          opacity: 0,
          y: -18,
          duration: 0.45,
          ease: 'power3.in',
        }).to(
          rootRef.current,
          {
            clipPath: 'inset(0% 0% 100% 0%)',
            duration: 0.95,
            ease: 'power4.inOut',
          },
          '-=0.12'
        );
      });
    };

    const tickAsset = () => {
      loaded += 1;
      const pct = Math.min(100, Math.round((loaded / total) * 100));
      updateUI(pct);
      if (loaded >= total) {
        launchExit();
      }
    };

    // Preload fonts + critical hero & Act II plates
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(tickAsset).catch(tickAsset);
    } else {
      tickAsset();
    }

    criticalUrls.forEach((url) => {
      const img = new Image();
      img.onload = tickAsset;
      img.onerror = tickAsset;
      img.src = url;
    });

    // Hard 3.5s safety timeout so slow connections never stall
    const safetyTimer = window.setTimeout(launchExit, 3500);

    return () => {
      window.clearTimeout(safetyTimer);
    };
  }, [onComplete]);

  if (done) return null;

  return (
    <div ref={rootRef} className="preloader" role="status" aria-label="Đang tải ấn phẩm tốt nghiệp">
      <div className="preloader-inner">
        <p className="preloader-eyebrow font-mono">2026</p>
        <h1 className="preloader-title font-display">{SUBJECT_INFO.fullName}</h1>

        <div className="preloader-meter">
          <div className="preloader-track">
            <div ref={barRef} className="preloader-bar" />
          </div>
          <span ref={progressRef} className="preloader-count font-mono">
            00
          </span>
        </div>
      </div>
    </div>
  );
}
