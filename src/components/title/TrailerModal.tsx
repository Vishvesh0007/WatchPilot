"use client";

import { useEffect, useState } from "react";
import { X, Play } from "lucide-react";

interface TrailerModalProps {
  isOpen: boolean;
  onClose: () => void;
  trailerUrl: string;
  title: string;
}

export function TrailerModal({
  isOpen,
  onClose,
  trailerUrl,
  title,
}: TrailerModalProps) {
  // Convert standard YouTube watch URL to youtube-nocookie.com embed URL
  const getEmbedUrl = (url: string) => {
    try {
      if (url.includes("youtube.com/watch")) {
        const u = new URL(url);
        const v = u.searchParams.get("v");
        if (v) return `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&rel=0`;
      }
      if (url.includes("youtu.be/")) {
        const id = url.split("youtu.be/")[1]?.split("?")[0];
        if (id) return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      }
      return url;
    } catch {
      return url;
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const embedSrc = getEmbedUrl(trailerUrl);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} Official Trailer`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-bg/85 backdrop-blur-md animate-in fade-in duration-200"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-4xl rounded-dialog border border-border bg-surface shadow-2xl overflow-hidden z-10 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-surface-2/60">
          <div className="flex items-center gap-2">
            <Play className="w-4 h-4 text-accent fill-accent" />
            <h3 className="font-display font-semibold text-sm sm:text-base text-text truncate">
              {title} — Official Trailer
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trailer"
            className="p-1 rounded-ctl text-muted hover:text-text hover:bg-surface-3 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Lazy 16:9 Video Frame */}
        <div className="relative w-full aspect-video bg-black flex items-center justify-center">
          <iframe
            src={embedSrc}
            title={`${title} Trailer`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
