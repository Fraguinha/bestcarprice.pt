import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useDeleteCar } from "@/hooks/use-api";
import { toast } from "@/hooks/use-toast";
import { formatMileage, formatPrice, getImageUrl, cn } from "@/lib/utils";
import type { Car } from "@/types/car";

interface RemoveCarDialogProps {
  car: Car;
  size?: "sm" | "icon";
  variant?: "destructive" | "outline";
  redirectTo?: string;
  className?: string;
}

export default function RemoveCarDialog({
  car,
  size = "sm",
  variant,
  redirectTo,
  className,
}: RemoveCarDialogProps) {
  const [open, setOpen] = useState(false);
  const remove = useDeleteCar();
  const navigate = useNavigate();

  const handleRemove = async () => {
    if (remove.isPending) return;
    try {
      await remove.mutateAsync(car.id);
      toast({ title: "Viatura apagada", description: `${car.make} ${car.model}` });
      setOpen(false);
      if (redirectTo) navigate(redirectTo, { replace: true });
    } catch (err) {
      toast({
        title: "Erro",
        description: err instanceof Error ? err.message : "Ocorreu um erro.",
        variant: "destructive",
      });
    }
  };

  const resolvedVariant = variant ?? (size === "icon" ? "outline" : "destructive");

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && remove.isPending) return; setOpen(next); }}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={resolvedVariant}
          size={size}
          aria-label="Apagar viatura"
          title="Apagar viatura"
          className={cn(
            size === "icon"
              ? "h-9 w-9 text-destructive hover:text-destructive"
              : "gap-1.5 whitespace-nowrap px-2.5",
            resolvedVariant === "outline" &&
              "border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive",
            className
          )}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
          {size !== "icon" && "Apagar"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tem a certeza que pretende apagar?</DialogTitle>
          <DialogDescription>
            Esta ação é irreversível e remove todas as fotografias associadas.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3">
          <div className="h-14 w-20 shrink-0 overflow-hidden rounded-md bg-muted">
            {car.images.length > 0 ? (
              <img src={getImageUrl(car.images[0]!, "thumb")} alt={`${car.make} ${car.model}`} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground">Sem foto</div>
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold">
              {car.make} {car.model} {car.version || ""}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {formatMileage(car.mileage)} · {formatPrice(car.price)}
            </p>
          </div>
        </div>
        <DialogFooter className="gap-2 pt-2">
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={remove.isPending}>
              Fechar
            </Button>
          </DialogClose>
          <Button type="button" variant="destructive" onClick={handleRemove} disabled={remove.isPending} className="gap-2">
            {remove.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Apagar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
