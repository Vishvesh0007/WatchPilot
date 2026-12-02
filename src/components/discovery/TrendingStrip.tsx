"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";
import { MediaListItem } from "@/modules/media/service";
import { MediaCard } from "@/components/media/MediaCard";

interface TrendingStripProps {
  items: MediaListItem[];
}

const AUTOPLAY_SPEED_PX_PER_SEC = 35;

export function TrendingStrip({ items }: TrendingStripProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const sequenceRef = useRef<HTMLDivElement>(null);

  const positionRef = useRef(0);
  const sequenceWidthRef = useRef(0);
  const isHoveredRef = useRef(false);
  const isFocusedRef = useRef(false);
  const isTouchingRef = useRef(false);
  const isInViewportRef = useRef(true);
  const manualPauseUntilRef = useRef(0);
  const touchResumeTimerRef = useRef<number | null>(null);
  const manualTransitionTimerRef = useRef<number | null>(null);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);

    const onChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const applyTransform = useCallback((x: number) => {
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${x}px, 0, 0)`;
    }
  }, []);

  const wrapPosition = useCallback((x: number): number => {
    const seqWidth = sequenceWidthRef.current;
    if (seqWidth <= 0) return x;
    let wrapped = x;
    while (wrapped <= -seqWidth) wrapped += seqWidth;
    while (wrapped > 0) wrapped -= seqWidth;
    return wrapped;
  }, []);

  // Measure single sequence width (including trailing gap) with ResizeObserver
  useEffect(() => {
    const seqEl = sequenceRef.current;
    if (!seqEl) return;

    const measure = () => {
      const rect = seqEl.getBoundingClientRect();
      if (rect.width > 0) {
        sequenceWidthRef.current = rect.width;
        positionRef.current = wrapPosition(positionRef.current);
        applyTransform(positionRef.current);
      }
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(seqEl);
    return () => observer.disconnect();
  }, [items.length, applyTransform, wrapPosition]);

  // Pause autoplay when the carousel is completely outside the viewport
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof IntersectionObserver === "undefined") return;

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          isInViewportRef.current = entry.isIntersecting;
        }
      },
      { threshold: 0 }
    );

    io.observe(viewport);
    return () => io.disconnect();
  }, [items.length]);

  // Single requestAnimationFrame controller for continuous RIGHT -> LEFT movement
  useEffect(() => {
    if (items.length === 0 || prefersReducedMotion) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const paused =
        !isInViewportRef.current ||
        isHoveredRef.current ||
        isFocusedRef.current ||
        isTouchingRef.current ||
        Date.now() < manualPauseUntilRef.current;

      if (!paused && sequenceWidthRef.current > 0) {
        // Decreasing X moves cards RIGHT -> LEFT
        const nextX = positionRef.current - AUTOPLAY_SPEED_PX_PER_SEC * dt;
        positionRef.current = wrapPosition(nextX);
        applyTransform(positionRef.current);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (touchResumeTimerRef.current !== null) {
        window.clearTimeout(touchResumeTimerRef.current);
      }
      if (manualTransitionTimerRef.current !== null) {
        window.clearTimeout(manualTransitionTimerRef.current);
      }
    };
  }, [items.length, prefersReducedMotion, applyTransform, wrapPosition]);

  const scroll = (direction: "left" | "right") => {
    const track = trackRef.current;
    const viewport = viewportRef.current;
    if (!track || !viewport) return;

    manualPauseUntilRef.current = Date.now() + 1800;
    const step = Math.max(360, Math.floor(viewport.clientWidth * 0.55));
    // Previous ("left") shifts visible cards right (+step); Next ("right") shifts them left (-step)
    const delta = direction === "left" ? step : -step;
    positionRef.current = wrapPosition(positionRef.current + delta);

    track.style.transition = "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)";
    applyTransform(positionRef.current);

    if (manualTransitionTimerRef.current !== null) {
      window.clearTimeout(manualTransitionTimerRef.current);
    }
    manualTransitionTimerRef.current = window.setTimeout(() => {
      if (trackRef.current) {
        trackRef.current.style.transition = "none";
      }
    }, 340);
  };

  if (!items.length) return null;

  return (
    <section aria-label="Trending Strip" className="flex flex-col gap-3 w-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-warning" />
          <h2 className="font-display font-semibold text-base sm:text-lg text-text">
            Trending This Week
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scroll("left")}
            aria-label="Scroll left"
            className="w-8 h-8 rounded-full border border-border bg-surface flex items-center justify-center text-muted hover:text-accent hover:border-accent/50 hover:bg-surface-2 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll("right")}
            aria-label="Scroll right"
            className="w-8 h-8 rounded-full border border-border bg-surface flex items-center justify-center text-muted hover:text-accent hover:border-accent/50 hover:bg-surface-2 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Carousel Viewport */}
      <div
        ref={viewportRef}
        onMouseEnter={() => {
          isHoveredRef.current = true;
        }}
        onMouseLeave={() => {
          isHoveredRef.current = false;
        }}
        onFocusCapture={() => {
          isFocusedRef.current = true;
        }}
        onBlurCapture={() => {
          isFocusedRef.current = false;
        }}
        onTouchStart={() => {
          isTouchingRef.current = true;
          if (touchResumeTimerRef.current !== null) {
            window.clearTimeout(touchResumeTimerRef.current);
          }
        }}
        onTouchEnd={() => {
          touchResumeTimerRef.current = window.setTimeout(() => {
            isTouchingRef.current = false;
          }, 1500);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            scroll("left");
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            scroll("right");
          }
        }}
        className="relative z-0 w-full overflow-hidden isolate [contain:paint] py-1.5 px-1 focus-visible:outline-accent"
        tabIndex={0}
      >
        {/* Animated Track: [Original Sequence] + [Duplicate Sequence] */}
        <div
          ref={trackRef}
          className="flex flex-nowrap w-max will-change-transform"
        >
          <div
            ref={sequenceRef}
            className="flex flex-nowrap gap-3.5 sm:gap-4 pr-3.5 sm:pr-4 shrink-0"
          >
            {items.map((item) => (
              <div
                key={`orig-${item.id}`}
                className="flex-shrink-0 w-40 sm:w-44 md:w-48"
              >
                <MediaCard media={item} variant="trending" />
              </div>
            ))}
          </div>

          <div
            aria-hidden="true"
            className="flex flex-nowrap gap-3.5 sm:gap-4 pr-3.5 sm:pr-4 shrink-0"
          >
            {items.map((item) => (
              <div
                key={`dup-${item.id}`}
                className="flex-shrink-0 w-40 sm:w-44 md:w-48"
              >
                <MediaCard media={item} variant="trending" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
