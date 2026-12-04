import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductImage } from './ProductImage';

export const HeroSlider: React.FC = () => {
  const { lang, banners, loadingCatalog } = useStore();
  const slides = banners.filter((b) => b.active).slice(0, 5);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [slides.length, paused]);

  useEffect(() => {
    if (index >= slides.length && slides.length > 0) {
      setIndex(0);
    }
  }, [slides.length, index]);

  if (loadingCatalog && slides.length === 0) {
    return (
      <div className="w-full aspect-[4/3] md:aspect-[16/6] bg-[#E4E4E7] animate-pulse" />
    );
  }

  if (slides.length === 0) return null;

  const goPrev = () => setIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setIndex((prev) => (prev + 1) % slides.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  return (
    <section
      aria-label="Featured collections"
      className="relative w-full overflow-hidden bg-[#0B1B2B] select-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {slides.map((slide, idx) => {
          const headline = lang === 'bn' ? slide.titleBn : slide.titleEn;
          const cta =
            (lang === 'bn' ? slide.ctaLabelBn : slide.ctaLabelEn) ||
            (lang === 'bn' ? 'এখনই দেখুন' : 'Shop now');

          return (
            <div
              key={slide.id}
              className="w-full shrink-0 relative aspect-[4/3] md:aspect-[16/6]"
            >
              <ProductImage
                src={slide.imageUrl}
                alt={headline}
                eager={idx === 0}
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 sm:pb-12 flex flex-col items-start gap-3">
                <h1 className="font-serif text-2xl sm:text-4xl md:text-5xl font-semibold text-white tracking-tight max-w-xl [text-wrap:balance]">
                  {headline}
                </h1>
                <Link
                  to={slide.linkUrl || '/shop'}
                  className="inline-flex items-center px-5 py-2.5 bg-[#C59B38] text-[#0B1B2B] text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#d6ad49] transition-colors"
                >
                  {cta}
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="hidden sm:flex items-center justify-center w-9 h-9 rounded-lg bg-black/35 text-white hover:bg-black/60 transition-colors absolute left-4 top-1/2 -translate-y-1/2"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="hidden sm:flex items-center justify-center w-9 h-9 rounded-lg bg-black/35 text-white hover:bg-black/60 transition-colors absolute right-4 top-1/2 -translate-y-1/2"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-2">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === index ? 'w-6 bg-[#C59B38]' : 'w-1.5 bg-white/60 hover:bg-white'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};
