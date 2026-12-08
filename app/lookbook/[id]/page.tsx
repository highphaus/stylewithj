'use client';

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import Navigation from '@/components/Navigation';
import AtelierFooter from '@/components/sections/AtelierFooter';
import {
  Look,
  seedLooks,
  contemporaryCategoryEdits,
  resortDestinationEdits,
  bridalFestiveEdits,
} from '@/lib/looks-data';

const STORAGE_KEY = 'swj_looks_v3';

const CURATED_GROUPS: { category: string; items: Look[] }[] = [
  { category: 'CONTEMPORARY DRESSING', items: contemporaryCategoryEdits },
  { category: 'RESORT & DESTINATION WEAR', items: resortDestinationEdits },
  { category: 'BRIDAL, FESTIVE & BEYOND', items: bridalFestiveEdits },
];

const CURATED_EDITS: Look[] = CURATED_GROUPS.flatMap((g) => g.items);

export default function LookPage() {
  const params = useParams();
  const router = useRouter();
  const id = (params?.id as string) || '';

  const [customLooks, setCustomLooks] = useState<Look[] | null>(null);
  const [viewerIdx, setViewerIdx] = useState<number | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return;
      const parsed: Look[] = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        setCustomLooks(parsed);
      }
    } catch {
      // Keep fast static defaults on storage read failure
    }
  }, []);

  const { look, prev, next, siblingEdits, isCurated } = useMemo(() => {
    const isCuratedSection = CURATED_EDITS.some((item) => item.id === id);
    const pool = isCuratedSection
      ? CURATED_EDITS.map((edit) => customLooks?.find((l) => l.id === edit.id) || edit)
      : customLooks && customLooks.length > 0
      ? customLooks
      : seedLooks;

    const idx = pool.findIndex((item) => item.id === id);
    if (idx === -1) {
      return { look: null, prev: null, next: null, siblingEdits: [] as Look[], isCurated: isCuratedSection };
    }

    const active = pool[idx];
    const group = isCuratedSection
      ? CURATED_GROUPS.find((g) => g.items.some((item) => item.id === id))
      : null;

    return {
      look: active,
      prev: pool[idx - 1] ?? null,
      next: pool[idx + 1] ?? null,
      siblingEdits: group
        ? group.items.map((item) => customLooks?.find((l) => l.id === item.id) || item)
        : [],
      isCurated: isCuratedSection,
    };
  }, [id, customLooks]);

  useEffect(() => {
    if (!look) {
      router.replace('/categories');
    }
  }, [look, router]);

  // Reset image viewer when navigating to another section
  useEffect(() => {
    setViewerIdx(null);
  }, [id]);

  const sectionImages = useMemo(() => {
    if (!look) return [];
    return look.images && look.images.length > 0 ? look.images : [look.image];
  }, [look]);

  const closeViewer = useCallback(() => setViewerIdx(null), []);
  const showPrevImg = useCallback(() => {
    setViewerIdx((cur) =>
      cur === null || sectionImages.length === 0
        ? null
        : (cur - 1 + sectionImages.length) % sectionImages.length
    );
  }, [sectionImages.length]);
  const showNextImg = useCallback(() => {
    setViewerIdx((cur) =>
      cur === null || sectionImages.length === 0
        ? null
        : (cur + 1) % sectionImages.length
    );
  }, [sectionImages.length]);

  useEffect(() => {
    if (viewerIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeViewer();
      if (e.key === 'ArrowLeft') showPrevImg();
      if (e.key === 'ArrowRight') showNextImg();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewerIdx, closeViewer, showPrevImg, showNextImg]);

  if (!look) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1A1A1A]">
      <Navigation />

      <main className="pt-24 sm:pt-28 pb-16 sm:pb-24 px-5 sm:px-10 lg:px-16 max-w-7xl mx-auto">
        {/* ── COMPACT TOP BREADCRUMB BAR ── */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/10">
          <Link
            href={isCurated ? '/categories' : '/lookbook'}
            prefetch
            className="inline-flex items-center gap-1.5 font-mono text-[9.5px] tracking-[0.22em] uppercase text-black/65 hover:text-black transition-colors"
          >
            <span>←</span>
            <span>{isCurated ? 'All Categories' : 'Back to Lookbook'}</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[8.5px] tracking-[0.2em] uppercase text-black/45">
              {sectionImages.length} {sectionImages.length === 1 ? 'Look' : 'Looks'}
            </span>
            <span className="px-3 py-1 bg-[#1A1A1A] text-white text-[8px] tracking-[0.2em] font-mono uppercase font-semibold rounded-xs">
              {look.category}
            </span>
          </div>
        </div>

        {/* ── QUICK SUBCATEGORY SWITCHER PILLS (1-CLICK SWITCH WITHIN CATEGORY) ── */}
        {siblingEdits.length > 1 && (
          <div className="pt-4 pb-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {siblingEdits.map((sib) => {
              const isActive = sib.id === look.id;
              return (
                <Link
                  key={sib.id}
                  href={`/lookbook/${sib.id}`}
                  prefetch
                  className={`px-3.5 py-2 text-[9px] font-mono uppercase tracking-[0.18em] rounded-xs border transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#1A1A1A] text-white border-[#1A1A1A] font-semibold'
                      : 'bg-white/80 text-black/70 border-black/15 hover:border-black hover:text-black'
                  }`}
                >
                  {sib.title}
                </Link>
              );
            })}
          </div>
        )}

        {/* ── CLEAN CONCISE HEADER ── */}
        <header className="py-6 sm:py-8 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-black/10 mb-8 sm:mb-10">
          <div className="max-w-2xl">
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-light text-[#1A1A1A] tracking-tight leading-tight">
              {look.title}
            </h1>
            <p className="font-sans text-xs sm:text-sm text-black/70 font-light leading-relaxed mt-2">
              {look.story}
            </p>
          </div>

          <Link
            href={`/connect?service=Occasion+Styling&inquiry=${encodeURIComponent(`Inquiry about ${look.title}`)}#book-makeover`}
            className="self-start md:self-auto px-5 py-3 bg-[#1A1A1A] text-white text-[9.5px] tracking-[0.22em] uppercase font-mono font-semibold hover:bg-black transition-colors rounded-xs whitespace-nowrap shadow-xs"
          >
            Book This Edit →
          </Link>
        </header>

        {/* ── ALL SECTION IMAGES GALLERY (CRISP CARDS, INSTANT LOAD) ── */}
        <section
          aria-label={`${look.title} Gallery`}
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            sectionImages.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
          } gap-5 sm:gap-7`}
        >
          {sectionImages.map((imgSrc, idx) => (
            <button
              key={`${look.id}-img-${idx}`}
              type="button"
              onClick={() => setViewerIdx(idx)}
              className="group relative aspect-[3/4] w-full overflow-hidden bg-[#EFECE6] border border-black/10 rounded-xs cursor-zoom-in text-left shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_14px_34px_rgba(0,0,0,0.08)] transition-shadow duration-300"
              title={`Open ${look.title} photo ${idx + 1}`}
            >
              <Image
                src={imgSrc}
                alt={`${look.title} - look ${idx + 1}`}
                fill
                quality={78}
                sizes="(max-width: 640px) 94vw, (max-width: 1024px) 47vw, 31vw"
                priority={idx === 0}
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className="object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.02]"
              />

              {/* Subtle Hover Zoom Cue (only on hover, zero idle clutter) */}
              <div className="pointer-events-none absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors duration-200 flex items-end justify-end p-3.5">
                <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 px-2.5 py-1 bg-black/80 text-white font-mono text-[8px] tracking-[0.2em] uppercase rounded-xs">
                  ⤢ Expand
                </span>
              </div>
            </button>
          ))}
        </section>

        {/* ── PREVIOUS / NEXT SECTION NAVIGATION ── */}
        <nav
          aria-label="Section navigation"
          className="mt-10 sm:mt-14 pt-8 border-t border-black/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3.5"
        >
          {prev ? (
            <Link
              href={`/lookbook/${prev.id}`}
              prefetch
              className="group flex-1 flex items-center gap-3.5 px-5 py-4 bg-white border border-black/15 hover:border-black rounded-xs transition-colors"
            >
              <span className="text-black/50 group-hover:text-black text-base transition-transform group-hover:-translate-x-0.5">
                ←
              </span>
              <div className="flex flex-col">
                <span className="font-mono text-[8.5px] tracking-[0.22em] text-black/45 uppercase">
                  Previous Section
                </span>
                <span className="font-serif text-base sm:text-lg text-[#1A1A1A] font-light">
                  {prev.title}
                </span>
              </div>
            </Link>
          ) : (
            <div className="hidden sm:block flex-1" />
          )}

          {next ? (
            <Link
              href={`/lookbook/${next.id}`}
              prefetch
              className="group flex-1 flex items-center justify-end gap-3.5 px-5 py-4 bg-[#1A1A1A] text-white hover:bg-black rounded-xs transition-colors text-right"
            >
              <div className="flex flex-col items-end">
                <span className="font-mono text-[8.5px] tracking-[0.22em] text-white/60 uppercase">
                  Next Section
                </span>
                <span className="font-serif text-base sm:text-lg text-white font-light">
                  {next.title}
                </span>
              </div>
              <span className="text-white/75 group-hover:text-white text-base transition-transform group-hover:translate-x-0.5">
                →
              </span>
            </Link>
          ) : (
            <Link
              href={isCurated ? '/categories' : '/lookbook'}
              prefetch
              className="flex-1 flex items-center justify-center sm:justify-end gap-2 px-5 py-4 bg-[#1A1A1A] text-white hover:bg-black rounded-xs transition-colors font-mono text-[9.5px] tracking-[0.22em] uppercase"
            >
              <span>All Categories</span>
              <span>→</span>
            </Link>
          )}
        </nav>
      </main>

      {/* ── ZERO-LAG BUILT-IN FULLSCREEN GALLERY VIEWER ── */}
      {viewerIdx !== null && sectionImages[viewerIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${look.title} image preview`}
          onClick={closeViewer}
          className="fixed inset-0 z-[100] bg-black/92 flex flex-col items-center justify-center p-4 sm:p-8"
        >
          <div className="w-full max-w-5xl flex items-center justify-between text-white/80 mb-3">
            <span className="font-mono text-[9.5px] tracking-[0.22em] uppercase">
              {look.title} · {viewerIdx + 1} / {sectionImages.length}
            </span>
            <button
              type="button"
              onClick={closeViewer}
              className="px-3 py-1.5 border border-white/25 hover:border-white text-white font-mono text-[9.5px] tracking-[0.2em] uppercase rounded-xs cursor-pointer"
            >
              Close ✕
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl h-[75vh] sm:h-[82vh] flex items-center justify-center"
          >
            <Image
              src={sectionImages[viewerIdx]}
              alt={`${look.title} - full view ${viewerIdx + 1}`}
              fill
              quality={85}
              sizes="95vw"
              priority
              className="object-contain"
            />

            {sectionImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={showPrevImg}
                  aria-label="Previous image"
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/75 hover:bg-black text-white border border-white/25 flex items-center justify-center text-lg cursor-pointer"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={showNextImg}
                  aria-label="Next image"
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/75 hover:bg-black text-white border border-white/25 flex items-center justify-center text-lg cursor-pointer"
                >
                  ›
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <AtelierFooter />
    </div>
  );
}
