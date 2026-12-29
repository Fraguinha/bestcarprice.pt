import { useState, useRef, useCallback, useEffect } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatPrice, formatMileage, formatPower, getImageUrl } from "@/lib/utils";
import type { Car } from "@/types/car";
import PhotoIndicators from "./PhotoIndicators";

interface CarCardProps {
  car: Car;
  isNew?: boolean;
}

export default function CarCard({ car, isNew }: CarCardProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [skipTransition, setSkipTransition] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);
  const startX = useRef(0);
  const didSwipe = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageCount = car.images.length;
  const hasMultiple = imageCount >= 2;
  const activeIndex = imageCount > 0 ? currentIndex % imageCount : 0;
  const visibleIndices = imageCount <= 1
    ? [0]
    : imageCount === 2
      ? [0, 1]
      : [(activeIndex - 1 + imageCount) % imageCount, activeIndex, (activeIndex + 1) % imageCount];

  useEffect(() => {
    setCurrentIndex((index) => imageCount > 0 ? index % imageCount : 0);
  }, [imageCount]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (typeof IntersectionObserver === "undefined") {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => setNearViewport(entries[0]?.isIntersecting ?? false),
      { rootMargin: "400px" },
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const goNext = useCallback(() => {
    if (!hasMultiple) return;
    setSkipTransition(activeIndex === imageCount - 1);
    setCurrentIndex((i) => ((i % imageCount) + 1) % imageCount);
  }, [activeIndex, imageCount, hasMultiple]);

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    setSkipTransition(activeIndex === 0);
    setCurrentIndex((i) => ((i % imageCount) - 1 + imageCount) % imageCount);
  }, [activeIndex, imageCount, hasMultiple]);

  const onDragStart = (x: number) => {
    if (!hasMultiple) return;
    startX.current = x;
    setIsDragging(true);
    didSwipe.current = false;
  };

  const onDragMove = (x: number) => {
    if (!isDragging) return;
    setDragOffset(x - startX.current);
  };

  const onDragEnd = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (Math.abs(dragOffset) > 50) {
      didSwipe.current = true;
      if (dragOffset < 0) goNext();
      else goPrev();
    }
    setDragOffset(0);
  };

  const handleTouchStart = (e: React.TouchEvent) => onDragStart(e.touches[0]!.clientX);
  const handleTouchMove = (e: React.TouchEvent) => onDragMove(e.touches[0]!.clientX);
  const handleTouchEnd = () => onDragEnd();

  const handleMouseDown = (e: React.MouseEvent) => { e.preventDefault(); onDragStart(e.clientX); };
  const handleMouseMove = (e: React.MouseEvent) => onDragMove(e.clientX);
  const handleMouseUp = () => onDragEnd();
  const handleMouseLeave = () => { if (isDragging) onDragEnd(); };

  const handleLinkClick = useCallback((e: React.MouseEvent) => {
    if (didSwipe.current) {
      e.preventDefault();
      didSwipe.current = false;
    }
  }, []);

  return (
    <Link to={`/car/${car.id}`} className="block h-full" onClick={handleLinkClick}>
      <div className="relative flex h-full flex-col overflow-hidden rounded-xl bg-card hover:shadow-lg transition-shadow duration-300 group">
        <div
          ref={containerRef}
          className="relative aspect-[16/10] overflow-hidden bg-muted select-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
        >
          {imageCount > 0 ? (
            <div
              className={`relative h-full ${isDragging || skipTransition || currentIndex !== activeIndex ? "" : "transition-transform duration-300 ease-out"}`}
              style={{
                width: `${imageCount * 100}%`,
                transform: `translateX(calc(-${activeIndex * (100 / imageCount)}% + ${dragOffset}px))`,
              }}
            >
              {visibleIndices.map((index) => {
                const image = car.images[index]!;
                const cardUrl = getImageUrl(image, "card");
                return (
                  <img
                    key={index}
                    src={cardUrl}
                    srcSet={`${cardUrl} 800w, ${getImageUrl(image, "gallery")} 1280w`}
                    sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw"
                    alt={`${car.make} ${car.model}`}
                    className="absolute top-0 h-full object-cover pointer-events-none"
                    style={{ left: `${index * (100 / imageCount)}%`, width: `${100 / imageCount}%` }}
                    draggable={false}
                    loading={nearViewport ? "eager" : "lazy"}
                    fetchPriority={index === activeIndex ? "high" : "low"}
                  />
                );
              })}
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
              <span className="text-4xl">🚗</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent pointer-events-none" />
          {car.sold && (
            <span className="absolute top-3 right-3 z-10 rounded-md bg-destructive px-3 py-1 text-sm font-bold uppercase tracking-wide text-destructive-foreground shadow-md pointer-events-none">
              Vendido
            </span>
          )}
          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); goPrev(); }}
                className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/50 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10 hidden md:flex"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); goNext(); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/50 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10 hidden md:flex"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center gap-3">
            <span className={`shrink-0 truncate rounded bg-black/70 px-2 py-1 text-sm font-bold text-white backdrop-blur-sm ${hasMultiple ? "max-w-[calc(100%-0.75rem)]" : "max-w-full"}`}>
              {formatPrice(car.price)}
            </span>
            {hasMultiple && (
              <PhotoIndicators
                currentIndex={activeIndex}
                total={car.images.length}
                variant="card"
                className="flex-1"
              />
            )}
          </div>
          {car.featured && (
            <span className="absolute top-3 left-3 flex h-3 w-3 pointer-events-none">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-400" />
            </span>
          )}
          {isNew && !car.featured && (
            <span className="absolute top-3 left-3 flex h-3 w-3 pointer-events-none">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-1.5 p-4">
          <div className="flex h-6 items-center justify-between gap-2">
            <h3 className="font-semibold text-base truncate">
              {car.make} {car.model}
            </h3>
            <Badge variant="secondary" className="text-xs shrink-0">
              {car.transmission === "Manual" ? "Manual" : "Auto"}
            </Badge>
          </div>
          <p
            aria-hidden={!car.version}
            className="h-5 truncate text-sm text-muted-foreground"
          >
            {car.version || "\u00A0"}
          </p>
          <p className="mt-auto h-4 truncate text-xs text-muted-foreground">
            {car.registration_date || "Registo p/ confirmar"} · {formatMileage(car.mileage)} · {car.fuel} · {formatPower(car.power)}
          </p>
        </div>

      </div>
    </Link>
  );
}
