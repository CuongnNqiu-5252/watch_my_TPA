import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { LOOKBOOK_PHOTOS, type OriginRect } from './data/monograph';
import { useSmoothScroll } from './hooks/useSmoothScroll';
import { AmbientStage, type AmbientStageHandle } from './webgl/AmbientStage';
import { Preloader } from './components/Preloader';
import { EditorialHeader } from './components/EditorialHeader';
import { ScrollSpine } from './components/ScrollSpine';
import { HeroAct } from './components/HeroAct';
import { StoryDepthAct } from './components/StoryDepthAct';
import { FlyingStoleAct } from './components/FlyingStoleAct';
import { HorizontalLookbookAct } from './components/HorizontalLookbookAct';
import { ObsidianFinaleAct } from './components/ObsidianFinaleAct';
import { WishesGuestbookAct } from './components/WishesGuestbookAct';
import { EditorialFooter } from './components/EditorialFooter';
import { LightboxModal } from './components/LightboxModal';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const { scrollRef, scrollTo } = useSmoothScroll();
  const ambientRef = useRef<AmbientStageHandle | null>(null);
  const darkMixRef = useRef<number>(0);

  const [preloaderDone, setPreloaderDone] = useState(false);
  const [isDarkHeader, setIsDarkHeader] = useState(false);
  const [lightboxState, setLightboxState] = useState<{
    index: number;
    originRect?: OriginRect;
  } | null>(null);

  const handleOpenLightbox = useCallback((index: number, originRect?: OriginRect) => {
    setLightboxState({ index, originRect });
  }, []);

  const handleDarkChange = useCallback((isDark: boolean) => {
    setIsDarkHeader(isDark);
    darkMixRef.current = isDark ? 1 : 0;
  }, []);

  const handleCelebrationBurst = useCallback(() => {
    ambientRef.current?.triggerCelebrationBurst(0, -0.35);
  }, []);

  const handlePreloaderDone = useCallback(() => {
    setPreloaderDone(true);
    // Re-measure ScrollTrigger cleanly once curtain exits
    window.setTimeout(() => ScrollTrigger.refresh(), 120);
  }, []);

  useEffect(() => {
    const onResize = () => ScrollTrigger.refresh();
    let timer = 0;
    const debounced = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(onResize, 220);
    };
    window.addEventListener('resize', debounced);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', debounced);
    };
  }, []);

  return (
    <>
      <Preloader onComplete={handlePreloaderDone} />

      {/* Persistent ambient champagne dust & delicate soap-bubble rings above opaque sections */}
      <AmbientStage ref={ambientRef} scrollRef={scrollRef} darkMixRef={darkMixRef} />

      <EditorialHeader isDarkSection={isDarkHeader} onNavigate={scrollTo} />

      <ScrollSpine isDarkSection={isDarkHeader} scrollRef={scrollRef} onNavigate={scrollTo} />

      <main className="page-shell">
        <HeroAct ready={preloaderDone} onScrollDown={() => scrollTo('#story')} />

        <StoryDepthAct />

        <FlyingStoleAct />

        <HorizontalLookbookAct
          photos={LOOKBOOK_PHOTOS}
          onOpenLightbox={handleOpenLightbox}
          onScrollToPos={scrollTo}
        />

        <ObsidianFinaleAct
          onCelebrationBurst={handleCelebrationBurst}
          onDarkChange={handleDarkChange}
        />

        <WishesGuestbookAct onCelebrationBurst={handleCelebrationBurst} />

        <EditorialFooter onBackToTop={() => scrollTo(0)} />
      </main>

      <LightboxModal
        photos={LOOKBOOK_PHOTOS}
        currentIndex={lightboxState?.index ?? null}
        originRect={lightboxState?.originRect}
        onClose={() => setLightboxState(null)}
        onChangeIndex={(nextIdx) => setLightboxState({ index: nextIdx })}
      />
    </>
  );
}
