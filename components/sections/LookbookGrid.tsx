'use client';
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useLooks } from '@/lib/use-looks';
import { Look, seedLooks, contemporaryCategoryEdits, resortDestinationEdits, bridalFestiveEdits } from '@/lib/looks-data';

interface AutoCarouselProps {
  images: string[];
  title: string;
  globalIdx: number;
  onOpenStory: () => void;
  onPrefetch?: () => void;
}

function CuratedLookCardCarousel({ images, title, globalIdx, onOpenStory, onPrefetch }: AutoCarouselProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const list = images && images.length > 0 ? images : ['/images/includes/IMG_0271.JPG.jpeg'];

  useEffect(() => {
    if (isPaused || list.length <= 1) return;

    // Stagger slightly so cards don't all flip at the exact same millisecond
    const intervalTime = 3200 + (globalIdx % 3) * 400;
    const timer = setInterval(() => {
      setCurrentIdx((prev) => (prev + 1) % list.length);
    }, intervalTime);

    return () => clearInterval(timer);
  }, [isPaused, list.length, globalIdx]);

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIdx((prev) => (prev - 1 + list.length) % list.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIdx((prev) => (prev + 1) % list.length);
  };

  const handleSelectDot = (e: React.MouseEvent, idx: number) => {
    e.stopPropagation();
    setCurrentIdx(idx);
  };

  return (
    <div
      onClick={onOpenStory}
      onMouseEnter={() => {
        setIsPaused(true);
        onPrefetch?.();
      }}
      onMouseLeave={() => setIsPaused(false)}
      className="relative aspect-[3/4] w-full overflow-hidden bg-black/5 cursor-pointer select-none group"
      title={`Click to view ${title}`}
    >
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={list[currentIdx]}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: 'easeInOut' }}
          className="absolute inset-0 w-full h-full"
        >
          <Image
            src={list[currentIdx]}
            alt={`${title} - image ${currentIdx + 1}`}
            fill
            className="object-cover object-center subpage-image-filter transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            sizes="(max-width: 768px) 100vw, 33vw"
            loading={globalIdx < 3 ? 'eager' : 'lazy'}
          />
        </motion.div>
      </AnimatePresence>

      {/* Matching Editorial Overlay */}
      <div className="subpage-image-overlay" />

      {/* Left/Right Click Nav Arrows (visible on hover) */}
      {list.length > 1 && (
        <>
          <button
            onClick={handlePrev}
            aria-label="Previous photo"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 text-xs backdrop-blur-sm border border-white/20 hover:scale-110 shadow-md"
          >
            ‹
          </button>
          <button
            onClick={handleNext}
            aria-label="Next photo"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 text-xs backdrop-blur-sm border border-white/20 hover:scale-110 shadow-md"
          >
            ›
          </button>
        </>
      )}

      {/* Bottom Center 3-Dot / 3-Dash Pagination Indicator */}
      {list.length > 1 && (
        <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1 bg-black/60 backdrop-blur-md rounded-full border border-white/15">
          {list.map((_, dotIdx) => (
            <button
              key={dotIdx}
              onClick={(e) => handleSelectDot(e, dotIdx)}
              aria-label={`Go to image ${dotIdx + 1}`}
              className={`h-1 transition-all duration-300 rounded-full ${
                dotIdx === currentIdx
                  ? 'w-5 bg-white shadow-sm'
                  : 'w-1.5 bg-white/40 hover:bg-white/70'
              }`}
            />
          ))}
        </div>
      )}

      {/* Center Hover Action Cue */}
      <div className="absolute inset-0 z-10 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center pointer-events-none">
        <span className="bg-black/90 text-white px-3.5 py-1.5 rounded-xs text-[8.5px] tracking-[0.25em] uppercase font-mono font-semibold border border-white/20 shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
          🔍 View Story & Details
        </span>
      </div>
    </div>
  );
}

interface RowHeadingInfo {
  title: string;
  subtitle: string;
}

const ROW_HEADINGS: RowHeadingInfo[] = [
  {
    title: 'Contemporary Dressing',
    subtitle: 'A curated expression of modern femininity, versatile silhouettes and understated elegance.',
  },
  {
    title: 'Resort & Destination Wear',
    subtitle: 'Effortless elegance for escapes, holidays and unforgettable destinations.',
  },
  {
    title: 'Bridal, Festive & Beyond',
    subtitle: "Thoughtfully styled looks for life's most special moments, from grand celebrations to intimate gatherings.",
  },
];

export default function LookbookGrid() {
  const { looks } = useLooks();
  const router = useRouter();

  const handleOpenLookStory = (look: Look) => {
    router.push(`/lookbook/${look.id}`);
  };

  // Row 1: Contemporary Dressing (4 cards); Row 2: Resort & Destination Wear (3 cards); Row 3: Bridal, Festive & Beyond (3 cards)
  const firstRowLooks = contemporaryCategoryEdits.map(
    (edit) => looks.find((l) => l.id === edit.id) || edit
  );
  const secondRowLooks = resortDestinationEdits.map(
    (edit) => looks.find((l) => l.id === edit.id) || edit
  );
  const thirdRowLooks = bridalFestiveEdits.map(
    (edit) => looks.find((l) => l.id === edit.id) || edit
  );
  const rows: Look[][] = [firstRowLooks, secondRowLooks, thirdRowLooks];

  return (
    <section className="w-full bg-[#FAF9F6] text-[#1A1A1A] py-16 sm:py-24 px-6 sm:px-12 lg:px-20 border-b border-black/10">
      <div className="max-w-7xl mx-auto flex flex-col gap-10 sm:gap-14">
        
        {/* ── HEADER ── */}
        <div className="pb-8 border-b border-black/15">
          <div className="max-w-2xl">
            <h2 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-light tracking-tight text-[#1A1A1A]">
              Find your style for every occasion
            </h2>
            <p className="font-sans text-xs sm:text-sm font-light text-black/70 leading-relaxed mt-3 max-w-xl">
              From everyday dressing and workwear to holidays and special occasions, discover styling that reflects your personality, complements your lifestyle, and makes you feel confident.
            </p>
          </div>
        </div>

        {/* ── EDITORIAL GALLERY GRID CHUNKED BY ROWS OF 3 ── */}
        <div className="space-y-16 sm:space-y-20">
            {rows.map((rowLooks, rowIdx) => {
              const rowInfo = ROW_HEADINGS[rowIdx] || ROW_HEADINGS[0];

              return (
                <section key={`row-${rowIdx}`} className="space-y-8 sm:space-y-10">
                  {/* Distinct Row Heading */}
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 sm:pb-6 border-b border-black/15">
                    <div>
                      <h3 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-light tracking-tight text-[#1A1A1A]">
                        {rowInfo.title}
                      </h3>
                    </div>
                    <p className="font-sans text-xs sm:text-sm font-light text-black/65 sm:text-right max-w-md leading-relaxed">
                      {rowInfo.subtitle}
                    </p>
                  </div>

                  {/* 3 Cards Grid for Each Category Row */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 sm:gap-10">
                    <AnimatePresence mode="popLayout">
                      {rowLooks.map((look, chunkIdx) => {
                        const globalIdx = rowIdx * 3 + chunkIdx;

                        return (
                          <motion.div
                            key={look.num + look.title}
                            layout
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ duration: 0.4, ease: "easeOut" }}
                            className="group bg-[#EFECE6] border border-black/10 rounded-xs overflow-hidden flex flex-col shadow-[0_4px_25px_rgba(0,0,0,0.02)] hover:shadow-[0_12px_35px_rgba(0,0,0,0.06)] transition-all duration-500"
                          >
                            {/* Auto-scrolling 3-image carousel card */}
                            <CuratedLookCardCarousel
                              images={look.images && look.images.length > 0 ? look.images : ([...contemporaryCategoryEdits, ...resortDestinationEdits, ...bridalFestiveEdits, ...seedLooks].find(s => s.id === look.id)?.images || [look.image])}
                              title={look.title}
                              globalIdx={globalIdx}
                              onOpenStory={() => handleOpenLookStory(look)}
                              onPrefetch={() => router.prefetch(`/lookbook/${look.id}`)}
                            />

                            {/* Look Metadata */}
                            <div className="p-6 flex-1 flex flex-col gap-3 bg-[#FAF9F6]">
                              <h4 className="font-serif text-xl sm:text-2xl font-light text-[#1A1A1A] leading-snug">
                                {look.title}
                              </h4>

                              <p className="font-sans text-xs text-black/75 leading-relaxed font-light">
                                {look.story}
                              </p>
                            </div>

                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </section>
              );
            })}
          </div>

      </div>
    </section>
  );
}