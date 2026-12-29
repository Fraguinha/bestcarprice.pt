import type { CarUploadProgress } from "@/lib/api";

function formatMegabytes(bytes: number): string {
  return (bytes / (1024 * 1024)).toLocaleString("pt-PT", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

interface UploadProgressProps {
  progress: CarUploadProgress;
  hasFiles?: boolean;
}

export default function UploadProgress({ progress, hasFiles = true }: UploadProgressProps) {
  const percent =
    progress.phase === "uploading" &&
    progress.loaded !== undefined &&
    progress.total !== undefined &&
    progress.total > 0
      ? Math.min(100, Math.floor((progress.loaded / progress.total) * 100))
      : null;

  const isProcessing = progress.phase === "processing";

  return (
    <div className="mt-4" role="status" aria-live="polite">
      <div
        role="progressbar"
        aria-label="Progresso do envio"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={isProcessing ? 100 : (percent ?? undefined)}
        className="h-2 w-full overflow-hidden rounded-full bg-secondary"
      >
        <div
          className={`h-full rounded-full bg-primary transition-[width] duration-150 ${
            isProcessing || percent === null ? "w-full animate-pulse" : ""
          }`}
          style={!isProcessing && percent !== null ? { width: `${percent}%` } : undefined}
        />
      </div>
      <small className="mt-1.5 block text-center text-xs text-muted-foreground">
        {isProcessing
          ? hasFiles
            ? "A processar fotos…"
            : "A guardar…"
          : progress.loaded !== undefined && progress.total !== undefined && percent !== null
            ? `A enviar fotos… ${percent}% (${formatMegabytes(progress.loaded)} / ${formatMegabytes(progress.total)} MB)`
            : "A enviar…"}
      </small>
    </div>
  );
}
