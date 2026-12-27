import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Send } from 'lucide-react';
import confetti from 'canvas-confetti';
import { INITIAL_WISHES, RELATION_OPTIONS, type WishEntry } from '../data/monograph';

gsap.registerPlugin(ScrollTrigger);

const STORAGE_KEY = 'tpa_2026_wishes_v1';

interface WishesGuestbookActProps {
  onCelebrationBurst: () => void;
}

export function WishesGuestbookAct({ onCelebrationBurst }: WishesGuestbookActProps) {
  const [wishes, setWishes] = useState<WishEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_WISHES;
  });

  const [name, setName] = useState('');
  const [relation, setRelation] = useState<string>(RELATION_OPTIONS[1]);
  const [message, setMessage] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const newestCardId = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes));
    } catch {
      // ignore storage errors
    }
  }, [wishes]);

  // Staggered GSAP entrance on initial wish cards when scrolling into view
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from('.wish-card', {
        y: 34,
        opacity: 0,
        duration: 0.8,
        stagger: 0.08,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '.wishes-cards',
          start: 'top 84%',
          once: true,
        },
      });
    }, section);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (!newestCardId.current || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-wish-id="${newestCardId.current}"]`);
    if (el) {
      gsap.fromTo(
        el,
        { y: 22, opacity: 0, scale: 0.98 },
        { y: 0, opacity: 1, scale: 1, duration: 0.65, ease: 'power3.out' }
      );
    }
    newestCardId.current = null;
  }, [wishes]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanMsg = message.trim();
    if (!cleanName || !cleanMsg) return;

    const id = `w-${Date.now()}`;
    newestCardId.current = id;

    const entry: WishEntry = {
      id,
      name: cleanName,
      relation,
      message: cleanMsg,
      date: new Date().toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
    };

    setWishes((prev) => [entry, ...prev]);
    setName('');
    setMessage('');
    setSubmittedNotice(true);
    onCelebrationBurst();
    confetti({
      particleCount: 45,
      spread: 60,
      origin: { y: 0.72 },
      colors: ['#7E1929', '#C4973B', '#F6F1EA'],
      disableForReducedMotion: true,
    });
    window.setTimeout(() => setSubmittedNotice(false), 3200);
  };

  return (
    <section id="wishes" ref={sectionRef} className="wishes-act">
      <div className="container">
        <div className="hairline-rule" />

        <div className="wishes-grid">
          {/* Left: Minimal Stationery Form */}
          <div className="wishes-form-col">
            <h2 className="wishes-heading font-display">
              Lưu <em>bút</em>
            </h2>

            <form className="wishes-form" onSubmit={handleSubmit}>
              <div className="form-field">
                <label htmlFor="wish-name" className="font-mono form-label">
                  Tên của bạn
                </label>
                <input
                  id="wish-name"
                  type="text"
                  required
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Minh Anh, Lớp QTKD K48..."
                  className="form-input"
                />
              </div>

              <div className="form-field">
                <span className="font-mono form-label">Mối quan hệ</span>
                <div className="relation-grid" role="radiogroup" aria-label="Chọn mối quan hệ">
                  {RELATION_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      role="radio"
                      aria-checked={relation === opt}
                      className={`relation-tag ${relation === opt ? 'is-active' : ''}`}
                      onClick={() => setRelation(opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="wish-msg" className="font-mono form-label">
                  Lời chúc
                </label>
                <textarea
                  id="wish-msg"
                  required
                  rows={3}
                  maxLength={420}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Viết vài dòng thật ấm áp..."
                  className="form-textarea"
                />
              </div>

              <div className="form-submit-row">
                <button type="submit" className="btn-editorial btn-editorial--crimson">
                  <Send size={14} strokeWidth={1.6} />
                  <span>Gửi lời chúc</span>
                </button>
                {submittedNotice && (
                  <span className="font-mono form-success" role="status">
                    Đã lưu ✓
                  </span>
                )}
              </div>
            </form>
          </div>

          {/* Right: Archival Wish Cards */}
          <div ref={listRef} className="wishes-list-col">
            <div className="wishes-cards">
              {wishes.map((w, idx) => (
                <article key={w.id} data-wish-id={w.id} className="wish-card">
                  <div className="wish-card-top">
                    <span className="font-mono wish-card-tag">{w.relation}</span>
                    <span className="font-mono wish-card-date">
                      № {String(wishes.length - idx).padStart(2, '0')} · {w.date}
                    </span>
                  </div>
                  <p className="wish-card-msg font-display">“{w.message}”</p>
                  <p className="wish-card-author font-mono">— {w.name}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
