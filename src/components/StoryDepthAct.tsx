import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DEPTH_SCENES } from '../data/monograph';
import { DepthPortraitCanvas } from '../webgl/DepthPortraitCanvas';

gsap.registerPlugin(ScrollTrigger, SplitText);

const STORY_SPECS = ['CTU', 'QTKD', 'K48', '2026'] as const;

export function StoryDepthAct() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const visualWrapRef = useRef<HTMLDivElement | null>(null);
  const manifestoRef = useRef<HTMLHeadingElement | null>(null);
  const [activeSceneId, setActiveSceneId] = useState<'diploma' | 'satin'>('diploma');

  const activeScene = DEPTH_SCENES.find((s) => s.id === activeSceneId) ?? DEPTH_SCENES[0];

  useEffect(() => {
    const section = sectionRef.current;
    const visualWrap = visualWrapRef.current;
    const manifesto = manifestoRef.current;
    if (!section || !visualWrap || !manifesto) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let splitManifesto: SplitText | null = null;
    let ctx: gsap.Context | null = null;
    let mounted = true;

    const init = async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      if (!mounted) return;

      ctx = gsap.context(() => {
        const frame = visualWrap.querySelector<HTMLElement>('.depth-stage-frame');
        if (frame) {
          gsap.fromTo(
            frame,
            { clipPath: 'inset(100% 0% 0% 0%)' },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              duration: 1.15,
              ease: 'power4.inOut',
              scrollTrigger: {
                trigger: frame,
                start: 'top 84%',
                once: true,
              },
            }
          );
        }

        gsap.fromTo(
          visualWrap,
          { y: 26 },
          {
            y: -26,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.35,
            },
          }
        );

        // STRICT VIETNAMESE SAFETY: split strictly by words, NEVER chars!
        splitManifesto = new SplitText(manifesto, {
          type: 'words',
          wordsClass: 'story-word',
        });

        gsap.fromTo(
          splitManifesto.words,
          { opacity: 0.18 },
          {
            opacity: 1,
            stagger: 0.08,
            ease: 'none',
            scrollTrigger: {
              trigger: manifesto,
              start: 'top 78%',
              end: 'bottom 52%',
              scrub: 0.4,
            },
          }
        );

        gsap.from('.story-spec-item', {
          y: 16,
          opacity: 0,
          duration: 0.7,
          stagger: 0.06,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.story-spec-row',
            start: 'top 88%',
            once: true,
          },
        });
      }, section);
    };

    init();

    return () => {
      mounted = false;
      ctx?.revert();
      splitManifesto?.revert();
    };
  }, []);

  return (
    <section id="story" ref={sectionRef} className="story-act">
      <div className="container">
        <div className="hairline-rule" />

        <div className="story-grid">
          {/* Left: Clean Interactive 3D Depth Frame + 2-tab switcher */}
          <div className="story-visual-col">
            <div ref={visualWrapRef} className="depth-stage-parallax">
              <DepthPortraitCanvas sceneData={activeScene} />
            </div>

            <div className="story-switch-row">
              <div className="seg-control" role="tablist" aria-label="Chọn khung hình 3D">
                {DEPTH_SCENES.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    role="tab"
                    aria-selected={activeSceneId === sc.id}
                    className={`seg-btn ${activeSceneId === sc.id ? 'is-active' : ''}`}
                    onClick={() => setActiveSceneId(sc.id)}
                  >
                    {sc.id === 'diploma' ? 'Bằng' : 'Lụa'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Scrubbed Word-by-Word Manifesto + Compact 4-item Spec Row */}
          <div className="story-text-col">
            <h2 ref={manifestoRef} className="story-manifesto font-display">
              Bốn mùa nắng Cần Thơ — một chương mới rực rỡ.
            </h2>

            <ul className="story-spec-row" aria-label="Thông tin niên khóa">
              {STORY_SPECS.map((spec) => (
                <li key={spec} className="story-spec-item font-mono">
                  {spec}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
