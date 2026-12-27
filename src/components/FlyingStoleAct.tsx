import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Layers } from 'lucide-react';
import { FlyingStoleCanvas } from '../webgl/FlyingStoleCanvas';

gsap.registerPlugin(ScrollTrigger);

export function FlyingStoleAct() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const scrollProgressRef = useRef(0);
  const [exploded, setExploded] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    const stageWrap = stageWrapRef.current;
    if (!section || !stageWrap) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      // Non-pinned scrubbed entrance so page flows smoothly into #gallery
      gsap.fromTo(
        stageWrap,
        { clipPath: 'inset(5% 4% 5% 4%)', scale: 0.96 },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          scale: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: stageWrap,
            start: 'top 88%',
            end: 'top 28%',
            scrub: 0.35,
            invalidateOnRefresh: true,
          },
        }
      );

      // Continuous 0..1 progress feed for gentle wind/depth breathing across #stole
      ScrollTrigger.create({
        trigger: section,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress;
        },
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section id="stole" ref={sectionRef} className="stole-act">
      <div className="container">
        <div className="hairline-rule" />

        <div ref={stageWrapRef} className="stole-stage-wrap">
          <button
            type="button"
            className={`stole-toggle-btn ${exploded ? 'is-active' : ''}`}
            onClick={() => setExploded((prev) => !prev)}
            aria-label={exploded ? 'Gom lại' : 'Tách lớp 3D'}
            title={exploded ? 'Gom lại' : 'Tách lớp 3D'}
            aria-pressed={exploded}
          >
            <Layers size={16} strokeWidth={1.5} />
          </button>

          <FlyingStoleCanvas exploded={exploded} scrollProgressRef={scrollProgressRef} />
        </div>
      </div>
    </section>
  );
}
