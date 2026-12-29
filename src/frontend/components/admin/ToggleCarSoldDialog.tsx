import { useState } from "react";
import { Loader2, ToggleLeft, ToggleRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useUpdateCar } from "@/hooks/use-api";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { Car } from "@/types/car";

interface ToggleCarSoldDialogProps {
  car: Car;
  size?: "sm" | "icon";
  compact?: boolean;
  className?: string;
}

export default function ToggleCarSoldDialog({ car, size = "sm", compact = false, className }: ToggleCarSoldDialogProps) {
  const [open, setOpen] = useState(false);
  const update = useUpdateCar();

  const handleToggle = async () => {
    if (update.isPending) return;
    const formData = new FormData();
    formData.append("sold", String(!car.sold));
    try {
      const updated = await update.mutateAsync({ id: car.id, data: formData });
      toast({ title: updated.sold ? "Viatura marcada como vendida" : "Viatura marcada como disponível" });
      setOpen(false);
    } catch (err) {
      toast({
        title: "Erro",
        description: err instanceof Error ? err.message : "Ocorreu um erro.",
        variant: "destructive",
      });
    }
  };

  const actionLabel = car.sold ? "Marcar como disponível" : "Marcar como vendido";
  const label = compact ? (car.sold ? "Vendido" : "Disponível") : actionLabel;

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && update.isPending) return; setOpen(next); }}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size={size}
          aria-label={actionLabel}
          title={actionLabel}
          className={cn(
            size !== "icon" && "gap-1.5 whitespace-nowrap px-2.5",
            car.sold
              ? "border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              : "border-emerald-500/40 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-400 dark:hover:bg-emerald-950/40",
            className
          )}
        >
          {car.sold ? (
            <ToggleLeft aria-hidden="true" className="h-4 w-4" />
          ) : (
            <ToggleRight aria-hidden="true" className="h-4 w-4" />
          )}
          {size !== "icon" && label}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Alterar disponibilidade</DialogTitle>
          <DialogDescription>
            {car.sold
              ? `Voltar a marcar ${car.make} ${car.model} como disponível?`
              : `Marcar ${car.make} ${car.model} como vendido?`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 pt-2">
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={update.isPending}>
              Fechar
            </Button>
          </DialogClose>
          <Button type="button" onClick={handleToggle} disabled={update.isPending} className="gap-2">
            {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Alterar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
