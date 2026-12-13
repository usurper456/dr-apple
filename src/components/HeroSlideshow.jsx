import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useBanners } from '@/hooks/useBanners';
import { heroSlides } from '@/data/heroSlides';

const AUTO_ADVANCE_MS = 6000;

export function HeroSlideshow() {
  const { banners, loading } = useBanners();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(null);

  // Fall back to the static slides until banners are set up
  const slides = loading
    ? []
    : banners.length > 0
      ? banners.map((b) => ({
          id: b.id,
          headline: b.title,
          subtext: b.subtitle,
          linkLabel: 'View product',
          href: b.cta_product_slug ? `/product/${b.cta_product_slug}` : '/shop',
          image: b.image_url,
          alt: b.title,
        }))
      : heroSlides;

  const next = useCallback(() => setIndex((i) => (i + 1) % slides.length), [slides.length]);
  const prev = useCallback(
    () => setIndex((i) => (i - 1 + slides.length) % slides.length),
    [slides.length]
  );

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [slides.length, index]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const t = window.setInterval(next, AUTO_ADVANCE_MS);
    return () => window.clearInterval(t);
  }, [paused, next, slides.length]);

  if (slides.length === 0) {
    return <div className="h-[60vh] min-h-[400px] w-full animate-pulse bg-[#f5f5f7]" />;
  }

  const onTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    if (dx > 40) prev();
    else if (dx < -40) next();
    touchStartX.current = null;
  };

  return (
    <section
      className="relative w-full overflow-hidden bg-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      aria-roledescription="carousel"
      aria-label="Shop news"
    >
      <div className="relative h-[80vh] min-h-[500px] max-h-[720px] w-full">
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-[1200ms] ease-out ${
              i === index ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
            aria-hidden={i !== index}
          >
            <img
              src={slide.image}
              alt={slide.alt}
              className="h-full w-full object-cover"
              loading={i === 0 ? 'eager' : 'lazy'}
              fetchPriority={i === 0 ? 'high' : 'low'}
            />
          </div>
        ))}

        <div className="absolute inset-x-0 bottom-0 z-10 px-6 pb-20 sm:px-10 sm:pb-24">
          <div className="max-w-site">
            {slides.map((slide, i) => (
              <div
                key={slide.id}
                className={`transition-opacity duration-700 ease-out ${
                  i === index ? 'opacity-100' : 'absolute opacity-0 pointer-events-none'
                }`}
                aria-hidden={i !== index}
              >
                <div className="flex flex-col items-start gap-4">
                  <h2 className="text-4xl font-bold leading-tight tracking-tight text-ink drop-shadow-sm sm:text-6xl">
                    {slide.headline}
                  </h2>
                  {slide.subtext && (
                    <p className="max-w-md text-base text-ink/80 sm:text-xl">
                      {slide.subtext}
                    </p>
                  )}
                  <Link
                    to={slide.href}
                    className="inline-flex items-center gap-1.5 rounded-full bg-ink px-6 py-3 text-[14px] font-semibold text-white transition-opacity hover:opacity-85"
                  >
                    {slide.linkLabel}
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {slides.length > 1 && (
        <div className="absolute bottom-6 right-6 z-10 flex gap-2 sm:right-10">
          {slides.map((s, i) => (
            <button
              key={s.id}
              onClick={() => setIndex(i)}
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === index}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === index ? 'w-6 bg-ink' : 'w-1.5 bg-ink/30'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
