import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, GripVertical, Image as ImageIcon, ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_PHOTOS, PHOTO_ACCEPT } from "@/lib/constants";
import type { PhotoItem } from "@/hooks/use-photo-picker";
import { cn } from "@/lib/utils";

interface PhotoPickerProps {
  items: PhotoItem[];
  onAdd: (files: FileList | null) => void;
  onRemove: (index: number) => void;
  onMove: (from: number, to: number) => void;
  disabled?: boolean;
}

type DragState = { from: number; to: number; pointerId: number };

const tileButtonClass =
  "flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-sm hover:bg-white disabled:cursor-default disabled:opacity-40";

export default function PhotoPicker({ items, onAdd, onRemove, onMove, disabled = false }: PhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [failedPreviews, setFailedPreviews] = useState<Set<string>>(() => new Set());
  const [dropActive, setDropActive] = useState(false);

  const dropIndex = (event: React.PointerEvent<HTMLButtonElement>, current: DragState): number => {
    const target = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-photo-index]");
    const index = Number(target?.dataset.photoIndex);
    return Number.isInteger(index) ? index : current.from;
  };

  const handleDragStart = (event: React.PointerEvent<HTMLButtonElement>, index: number) => {
    if (disabled || !event.isPrimary || event.button !== 0) return;
    const current = { from: index, to: index, pointerId: event.pointerId };
    dragRef.current = current;
    setDrag(current);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const current = dragRef.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const to = dropIndex(event, current);
    if (to !== current.to) {
      dragRef.current = { ...current, to };
      setDrag(dragRef.current);
    }
  };

  const cancelDrag = (pointerId: number) => {
    if (dragRef.current?.pointerId !== pointerId) return;
    dragRef.current = null;
    setDrag(null);
  };

  const handleDragEnd = (event: React.PointerEvent<HTMLButtonElement>) => {
    const current = dragRef.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const to = dropIndex(event, current);
    cancelDrag(event.pointerId);
    onMove(current.from, to);
  };

  return (
    <div
      onDragOver={(event) => {
        if (disabled) return;
        event.preventDefault();
        setDropActive(true);
      }}
      onDragLeave={() => setDropActive(false)}
      onDrop={(event) => {
        if (disabled) return;
        event.preventDefault();
        setDropActive(false);
        onAdd(event.dataTransfer.files);
      }}
    >
      {items.length > 0 ? (
        <ul className="mb-4 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3">
          {items.map((item, index) => (
            <li
              key={item.key}
              data-photo-index={index}
              className={cn(
                "relative overflow-hidden rounded-lg bg-muted shadow-sm ring-1 ring-border",
                drag?.from === index && "opacity-50",
                drag && drag.to === index && drag.from !== index && "ring-2 ring-primary"
              )}
            >
              {"file" in item && failedPreviews.has(item.key) ? (
                <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 px-2 text-center text-muted-foreground">
                  <ImageIcon className="h-5 w-5" aria-hidden="true" />
                  <span className="max-w-full truncate text-[10px] font-semibold uppercase">
                    {item.file.name.includes(".") ? item.file.name.split(".").pop() : "IMG"}
                  </span>
                  <span className="max-w-full truncate text-[10px]">{item.file.name}</span>
                </div>
              ) : (
                <img
                  src={item.preview}
                  alt={`Foto ${index + 1}`}
                  draggable={false}
                  className="aspect-[4/3] h-auto w-full object-cover"
                  onError={
                    "file" in item
                      ? () => {
                          setFailedPreviews((prev) => {
                            if (prev.has(item.key)) return prev;
                            const next = new Set(prev);
                            next.add(item.key);
                            return next;
                          });
                        }
                      : undefined
                  }
                />
              )}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/65 to-transparent"
              />
              {index === 0 && (
                <span className="absolute left-1.5 top-1.5 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-primary-foreground shadow-sm">
                  Capa
                </span>
              )}
              <span className="absolute right-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-black/70 px-1.5 text-xs font-bold text-white">
                {index + 1}
              </span>
              <div className="absolute inset-x-0 bottom-1.5 flex justify-center gap-1.5">
                <button
                  type="button"
                  aria-label={`Mover foto ${index + 1} para a esquerda`}
                  onClick={() => onMove(index, index - 1)}
                  disabled={disabled || index === 0}
                  className={tileButtonClass}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Arrastar foto ${index + 1} para alterar a ordem`}
                  disabled={disabled}
                  onPointerDown={(event) => handleDragStart(event, index)}
                  onPointerMove={handleDragMove}
                  onPointerUp={handleDragEnd}
                  onPointerCancel={(event) => cancelDrag(event.pointerId)}
                  onLostPointerCapture={(event) => cancelDrag(event.pointerId)}
                  className={cn(tileButtonClass, "cursor-grab touch-none active:cursor-grabbing")}
                >
                  <GripVertical className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Remover foto ${index + 1}`}
                  onClick={() => onRemove(index)}
                  disabled={disabled}
                  className={cn(tileButtonClass, "text-destructive")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Mover foto ${index + 1} para a direita`}
                  onClick={() => onMove(index, index + 1)}
                  disabled={disabled || index === items.length - 1}
                  className={tileButtonClass}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "mb-4 flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-8 text-center text-muted-foreground transition-colors",
            dropActive
              ? "border-primary bg-primary/10 text-foreground"
              : "border-border bg-muted/40 hover:border-primary/60 hover:bg-muted/70"
          )}
        >
          <ImagePlus aria-hidden="true" className="h-8 w-8" />
          <span className="text-sm font-medium">Nenhuma foto selecionada</span>
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={PHOTO_ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          onAdd(event.target.files);
          event.target.value = "";
        }}
      />
      <div className="text-center">
        <Button
          type="button"
          variant={dropActive ? "default" : "outline"}
          onClick={() => inputRef.current?.click()}
          disabled={disabled || items.length >= MAX_PHOTOS}
          className="gap-2"
        >
          <ImagePlus aria-hidden="true" className="h-4 w-4" />
          Adicionar fotos
        </Button>
        <small className="mt-2 block text-xs text-muted-foreground">
          {items.length} / {MAX_PHOTOS} fotos · a primeira foto é a capa
        </small>
      </div>
    </div>
  );
}
