import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Award, PartyPopper } from 'lucide-react';
import confetti from 'canvas-confetti';
import { FINALE_ASSETS } from '../data/monograph';
import { RainRippleCanvas } from '../webgl/RainRippleCanvas';

gsap.registerPlugin(ScrollTrigger, SplitText);

interface ObsidianFinaleActProps {
  onCelebrationBurst: () => void;
  onDarkChange: (isDark: boolean) => void;
}

const STORAGE_KEY = 'tpa_2026_cap_toss_count';

export function ObsidianFinaleAct({
  onCelebrationBurst,
  onDarkChange,
}: ObsidianFinaleActProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const counterValRef = useRef<HTMLSpanElement | null>(null);

  const [tossCount, setTossCount] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? parseInt(saved, 10) || 48 : 48;
    } catch {
      return 48;
    }
  });
  const [justTossed, setJustTossed] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    const heading = headingRef.current;
    if (!section || !heading) return;

    const trigger = ScrollTrigger.create({
      trigger: section,
      start: 'top 64px',
      end: 'bottom 64px',
      onEnter: () => onDarkChange(true),
      onEnterBack: () => onDarkChange(true),
      onLeave: () => onDarkChange(false),
      onLeaveBack: () => onDarkChange(false),
    });

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let splitHeading: SplitText | null = null;
    let ctx: gsap.Context | null = null;
    let mounted = true;

    const init = async () => {
      if (prefersReduced) return;
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      if (!mounted) return;

      ctx = gsap.context(() => {
        const rainFrame = section.querySelector<HTMLElement>('.rain-ripple-frame');
        if (rainFrame) {
          gsap.fromTo(
            rainFrame,
            { clipPath: 'inset(100% 0% 0% 0%)' },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              duration: 1.15,
              ease: 'power4.inOut',
              scrollTrigger: {
                trigger: rainFrame,
                start: 'top 84%',
                once: true,
              },
            }
          );
        }

        // STRICT VIETNAMESE SAFETY: split strictly by lines, NEVER chars!
        splitHeading = new SplitText(heading, {
          type: 'lines',
          linesClass: 'split-line-inner',
          mask: 'lines',
        });

        section.querySelectorAll('.split-line-inner').forEach((el) => {
          const parent = el.parentElement;
          if (parent && parent !== heading) {
            parent.style.paddingTop = '0.22em';
            parent.style.paddingBottom = '0.2em';
            parent.style.marginTop = '-0.22em';
            parent.style.marginBottom = '-0.2em';
          }
        });

        gsap.from(splitHeading.lines, {
          yPercent: 108,
          opacity: 0,
          duration: 1.0,
          stagger: 0.1,
          ease: 'power4.out',
          scrollTrigger: {
            trigger: heading,
            start: 'top 84%',
            once: true,
          },
        });

        gsap.from('.finale-reveal', {
          y: 26,
          opacity: 0,
          duration: 0.85,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: section,
            start: 'top 74%',
            once: true,
          },
        });
      }, section);
    };

    init();

    return () => {
      mounted = false;
      trigger.kill();
      ctx?.revert();
      splitHeading?.revert();
    };
  }, [onDarkChange]);

  const handleTossCap = () => {
    const next = tossCount + 1;
    setTossCount(next);
    setJustTossed(true);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // ignore quota errors
    }

    // Tactile back.out(2.2) bounce pop on counter value
    if (counterValRef.current) {
      gsap
        .timeline({ overwrite: true })
        .to(counterValRef.current, { scale: 1.2, duration: 0.15, ease: 'power2.out' })
        .to(counterValRef.current, { scale: 1, duration: 0.45, ease: 'back.out(2.2)' });
    }

    onCelebrationBurst();
    confetti({
      particleCount: 85,
      spread: 76,
      startVelocity: 42,
      origin: { y: 0.68 },
      colors: ['#7E1929', '#C4973B', '#F6F1EA', '#D9B86C', '#9E2A3B'],
      ticks: 240,
      gravity: 0.92,
      scalar: 0.92,
      disableForReducedMotion: true,
    });

    window.setTimeout(() => setJustTossed(false), 650);
  };

  return (
    <section id="finale" ref={sectionRef} className="finale-act">
      <div className="container">
        <div className="hairline-rule hairline-rule--dark" />

        <div className="finale-grid">
          {/* Left: Clean Rain-Ripple Courtyard Finale Photo */}
          <div className="finale-rain-col">
            <RainRippleCanvas
              imageSrc={FINALE_ASSETS.rainPhoto}
              alt="Tạ Phương Anh giơ cao mũ tốt nghiệp giữa sân trường sau cơn mưa chiều"
            />
          </div>

          {/* Right: Minimal Closing Tribute + Cap Toss + Closing Smile */}
          <div className="finale-copy-col">
            <h2 ref={headingRef} className="finale-heading font-display">
              Tung mũ, <em>mở lối.</em>
            </h2>

            <div className="finale-action-row finale-reveal">
              <button
                type="button"
                className={`btn-editorial btn-editorial--crimson finale-toss-btn ${
                  justTossed ? 'is-bursting' : ''
                }`}
                onClick={handleTossCap}
              >
                <PartyPopper size={16} strokeWidth={1.6} />
                <span>Tung Mũ</span>
              </button>

              <div className="finale-counter">
                <Award size={15} strokeWidth={1.5} className="finale-counter-icon" />
                <span ref={counterValRef} className="font-mono finale-counter-val">
                  {tossCount}
                </span>
              </div>
            </div>

            <div className="finale-smile-card finale-reveal">
              <img
                src={FINALE_ASSETS.closingSmile}
                alt="Nụ cười rạng rỡ ngày tốt nghiệp của Tạ Phương Anh"
                className="finale-smile-img"
              />
              <span className="font-mono finale-smile-year">2026</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
