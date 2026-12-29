import { useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import PhotoPicker from "@/components/admin/PhotoPicker";
import UploadProgress from "@/components/admin/UploadProgress";
import { useUpdateCar } from "@/hooks/use-api";
import { photoPayload, usePhotoPicker } from "@/hooks/use-photo-picker";
import { toast } from "@/hooks/use-toast";
import { getImageUrl } from "@/lib/utils";
import type { CarUploadProgress } from "@/lib/api";
import type { Car } from "@/types/car";

interface ManagePhotosDialogProps {
  car: Car;
}

export default function ManagePhotosDialog({ car }: ManagePhotosDialogProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const handleOpenChange = (value: boolean) => {
    if (!value && pending) return;
    setOpen(value);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label="Gerir fotos" className="gap-1.5">
          <Camera aria-hidden="true" className="h-4 w-4" />
          Fotos
        </Button>
      </DialogTrigger>
      <DialogContent
        onInteractOutside={(event) => { if (pending) event.preventDefault(); }}
        onEscapeKeyDown={(event) => { if (pending) event.preventDefault(); }}
        className="flex h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden rounded-none p-0 sm:h-auto sm:max-h-[90dvh] sm:max-w-2xl sm:rounded-xl"
      >
        {open && (
          <ManagePhotosForm
            car={car}
            onPendingChange={setPending}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface ManagePhotosFormProps {
  car: Car;
  onPendingChange: (pending: boolean) => void;
  onDone: () => void;
}

function ManagePhotosForm({ car, onPendingChange, onDone }: ManagePhotosFormProps) {
  const update = useUpdateCar();
  const photos = usePhotoPicker(() =>
    car.images.map((image) => ({
      key: `existing-${image}`,
      preview: getImageUrl(image, "thumb"),
      existing: image,
    }))
  );
  const [progress, setProgress] = useState<CarUploadProgress | null>(null);
  const isPending = progress !== null;

  const handleSave = async () => {
    if (isPending) return;
    const { order, files } = photoPayload(photos.items);
    const formData = new FormData();
    formData.append("imageOrder", JSON.stringify(order));
    files.forEach((file) => formData.append("images", file));

    onPendingChange(true);
    setProgress({ phase: "uploading" });
    try {
      await update.mutateAsync({ id: car.id, data: formData, onProgress: setProgress });
      toast({ title: "Fotos guardadas" });
      onPendingChange(false);
      onDone();
    } catch (err) {
      toast({
        title: "Erro",
        description: err instanceof Error ? err.message : "Ocorreu um erro.",
        variant: "destructive",
      });
    } finally {
      onPendingChange(false);
      setProgress(null);
    }
  };

  return (
    <>
      <DialogHeader className="shrink-0 border-b border-border/60 px-5 py-4 pr-12 text-left sm:px-6">
        <DialogTitle>Gerir Fotos</DialogTitle>
      </DialogHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
        <PhotoPicker
          items={photos.items}
          onAdd={photos.add}
          onRemove={photos.remove}
          onMove={photos.move}
          disabled={isPending}
        />
        {progress && <UploadProgress progress={progress} hasFiles={photos.items.some((item) => "file" in item)} />}
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 bg-background px-5 py-3 sm:px-6">
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={isPending}>
            Fechar
          </Button>
        </DialogClose>
        <Button type="button" onClick={handleSave} disabled={isPending} className="gap-2">
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isPending ? "A guardar…" : "Guardar"}
        </Button>
      </div>
    </>
  );
}
