"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";
import { MediaListItem } from "@/modules/media/service";
import { MediaCard } from "@/components/media/MediaCard";

interface TrendingStripProps {
  items: MediaListItem[];
}

type CarouselInteractionState =
  | "idle"
  | "hover-paused"
  | "pending-drag"
  | "dragging"
  | "resume-pending";

const AUTOPLAY_SPEED_PX_PER_SEC = 35;
const DRAG_THRESHOLD_PX = 6;
const DRAG_RESUME_DELAY_MS = 1500;
const TOUCH_RESUME_DELAY_MS = 1200;

export function TrendingStrip({ items }: TrendingStripProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const sequenceRef = useRef<HTMLDivElement>(null);

  const sequenceWidthRef = useRef(0);
  const subpixelCarryRef = useRef(0);
  const initializedRef = useRef(false);
  const lastTimestampRef = useRef<number | null>(null);

  const stateRef = useRef<CarouselInteractionState>("idle");
  const isPointerInsideRef = useRef(false);
  const isFocusedRef = useRef(false);
  const isTouchingRef = useRef(false);
  const isInViewportRef = useRef(true);
  const resumeTimerRef = useRef<number | null>(null);

  const startXRef = useRef(0);
  const startScrollLeftRef = useRef(0);
  const activePointerIdRef = useRef<number | null>(null);
  const didDragRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const clearResumeTimer = useCallback(() => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  }, []);

  const scheduleAutoplayResume = useCallback(
    (delayMs: number) => {
      clearResumeTimer();
      stateRef.current = "resume-pending";
      resumeTimerRef.current = window.setTimeout(() => {
        resumeTimerRef.current = null;
        if (
          stateRef.current === "resume-pending" &&
          !isTouchingRef.current
        ) {
          stateRef.current = "idle";
          lastTimestampRef.current = null;
        }
      }, delayMs);
    },
    [clearResumeTimer]
  );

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

  const wrapScroll = useCallback((el: HTMLDivElement) => {
    const seqWidth = sequenceWidthRef.current;
    if (seqWidth <= 0) return;
    if (el.scrollLeft < seqWidth * 0.5) {
      el.scrollLeft += seqWidth;
    } else if (el.scrollLeft >= seqWidth * 1.5) {
      el.scrollLeft -= seqWidth;
    }
  }, []);

  // Measure single sequence width and initialize in the middle sequence
  useEffect(() => {
    const seqEl = sequenceRef.current;
    const viewport = viewportRef.current;
    if (!seqEl || !viewport) return;

    const measure = () => {
      const rect = seqEl.getBoundingClientRect();
      if (rect.width > 0) {
        sequenceWidthRef.current = rect.width;
        if (!initializedRef.current) {
          viewport.scrollLeft = rect.width;
          initializedRef.current = true;
        } else {
          wrapScroll(viewport);
        }
      }
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(seqEl);
    return () => observer.disconnect();
  }, [items.length, wrapScroll]);

  // Pause autoplay when completely outside the viewport
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof IntersectionObserver === "undefined") return;

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          isInViewportRef.current = entry.isIntersecting;
          if (entry.isIntersecting) {
            lastTimestampRef.current = null;
          }
        }
      },
      { threshold: 0 }
    );

    io.observe(viewport);
    return () => io.disconnect();
  }, [items.length]);

  // Single recoverable requestAnimationFrame loop for RIGHT -> LEFT autoplay
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || items.length === 0 || prefersReducedMotion) return;

    let rafId = 0;

    const tick = (now: number) => {
      if (lastTimestampRef.current === null) {
        lastTimestampRef.current = now;
      }
      const dt = Math.min((now - lastTimestampRef.current) / 1000, 0.05);
      lastTimestampRef.current = now;

      const canAutoplay =
        stateRef.current === "idle" &&
        isInViewportRef.current &&
        !isFocusedRef.current &&
        !isTouchingRef.current &&
        sequenceWidthRef.current > 0;

      if (canAutoplay) {
        subpixelCarryRef.current += AUTOPLAY_SPEED_PX_PER_SEC * dt;
        const wholePx = Math.trunc(subpixelCarryRef.current);
        if (wholePx >= 1) {
          viewport.scrollLeft += wholePx;
          subpixelCarryRef.current -= wholePx;
          wrapScroll(viewport);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      clearResumeTimer();
    };
  }, [items.length, prefersReducedMotion, wrapScroll, clearResumeTimer]);

  const finishMouseDrag = useCallback(() => {
    if (
      stateRef.current !== "pending-drag" &&
      stateRef.current !== "dragging"
    ) {
      return;
    }

    const wasDragging = stateRef.current === "dragging";
    const viewport = viewportRef.current;
    if (
      viewport &&
      activePointerIdRef.current !== null &&
      viewport.hasPointerCapture?.(activePointerIdRef.current)
    ) {
      try {
        viewport.releasePointerCapture(activePointerIdRef.current);
      } catch {
        // Ignore if already released
      }
    }
    activePointerIdRef.current = null;
    setIsDragging(false);

    if (wasDragging) {
      // Resume autoplay after 1.5s even if pointer remains inside the carousel
      scheduleAutoplayResume(DRAG_RESUME_DELAY_MS);
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 0);
    } else {
      stateRef.current = isPointerInsideRef.current ? "hover-paused" : "idle";
      lastTimestampRef.current = null;
    }
  }, [scheduleAutoplayResume]);

  // Global pointerup/pointercancel safety net if mouse is released outside carousel
  useEffect(() => {
    const onWindowPointerEnd = () => {
      finishMouseDrag();
    };
    window.addEventListener("pointerup", onWindowPointerEnd);
    window.addEventListener("pointercancel", onWindowPointerEnd);
    return () => {
      window.removeEventListener("pointerup", onWindowPointerEnd);
      window.removeEventListener("pointercancel", onWindowPointerEnd);
    };
  }, [finishMouseDrag]);

  const scroll = (direction: "left" | "right") => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    wrapScroll(viewport);
    const step = Math.max(360, Math.floor(viewport.clientWidth * 0.55));
    viewport.scrollBy({
      left: direction === "left" ? -step : step,
      behavior: "smooth",
    });
    scheduleAutoplayResume(DRAG_RESUME_DELAY_MS);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const viewport = viewportRef.current;
    if (!viewport) return;

    clearResumeTimer();
    isFocusedRef.current = false;
    stateRef.current = "pending-drag";
    didDragRef.current = false;
    activePointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startScrollLeftRef.current = viewport.scrollLeft;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      e.pointerType !== "mouse" ||
      (stateRef.current !== "pending-drag" && stateRef.current !== "dragging")
    ) {
      return;
    }
    const viewport = viewportRef.current;
    if (!viewport) return;

    const dx = e.clientX - startXRef.current;
    if (stateRef.current === "pending-drag" && Math.abs(dx) > DRAG_THRESHOLD_PX) {
      stateRef.current = "dragging";
      didDragRef.current = true;
      setIsDragging(true);
      try {
        viewport.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }

    if (stateRef.current === "dragging") {
      viewport.scrollLeft = startScrollLeftRef.current - dx;
      wrapScroll(viewport);
    }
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

      {/* Scrollable Carousel Viewport */}
      <div
        ref={viewportRef}
        onMouseEnter={() => {
          isPointerInsideRef.current = true;
          if (stateRef.current === "idle") {
            stateRef.current = "hover-paused";
          }
        }}
        onMouseLeave={() => {
          isPointerInsideRef.current = false;
          isFocusedRef.current = false;
          if (
            stateRef.current === "hover-paused" ||
            stateRef.current === "resume-pending"
          ) {
            clearResumeTimer();
            stateRef.current = "idle";
            lastTimestampRef.current = null;
          }
        }}
        onFocusCapture={() => {
          isFocusedRef.current = true;
        }}
        onBlurCapture={() => {
          isFocusedRef.current = false;
          lastTimestampRef.current = null;
        }}
        onTouchStart={() => {
          isTouchingRef.current = true;
          clearResumeTimer();
        }}
        onTouchEnd={() => {
          isTouchingRef.current = false;
          scheduleAutoplayResume(TOUCH_RESUME_DELAY_MS);
        }}
        onTouchCancel={() => {
          isTouchingRef.current = false;
          scheduleAutoplayResume(TOUCH_RESUME_DELAY_MS);
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishMouseDrag}
        onPointerCancel={finishMouseDrag}
        onLostPointerCapture={finishMouseDrag}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          if (didDragRef.current) {
            e.preventDefault();
            e.stopPropagation();
            didDragRef.current = false;
          }
        }}
        onScroll={() => {
          if (viewportRef.current) wrapScroll(viewportRef.current);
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
        className={`relative z-0 w-full overflow-x-auto overflow-y-hidden isolate [contain:paint] scrollbar-none [-webkit-overflow-scrolling:touch] touch-pan-x touch-pan-y py-1.5 px-1 focus-visible:outline-accent ${
          isDragging ? "cursor-grabbing select-none" : "cursor-grab"
        }`}
        tabIndex={0}
      >
        <div className="flex flex-nowrap w-max">
          <div
            ref={sequenceRef}
            className="flex flex-nowrap gap-3.5 sm:gap-4 pr-3.5 sm:pr-4 shrink-0"
          >
            {items.map((item) => (
              <div
                key={`seq1-${item.id}`}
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
                key={`seq2-${item.id}`}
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
                key={`seq3-${item.id}`}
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
