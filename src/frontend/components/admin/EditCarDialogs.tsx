import { useState, type FormEvent } from "react";
import { Loader2, Pencil, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useUpdateCar } from "@/hooks/use-api";
import { toast } from "@/hooks/use-toast";
import { BODY_TYPE_OPTIONS, FUEL_OPTIONS, REGISTRATION_DATE_PATTERN, TRANSMISSION_OPTIONS } from "@/lib/constants";
import type { Car } from "@/types/car";

export type SpecField =
  | "registration_date"
  | "mileage"
  | "fuel"
  | "transmission"
  | "power"
  | "displacement"
  | "color"
  | "seats"
  | "body_type"
  | "origin";

interface SpecMeta {
  title: string;
  label: string;
  kind: "text" | "number" | "select";
  options?: string[];
  allowEmpty?: boolean;
  placeholder?: string;
  pattern?: string;
  patternTitle?: string;
  maxLength?: number;
  min?: string;
  step?: string;
}

const SPEC_META: Record<SpecField, SpecMeta> = {
  registration_date: {
    title: "Alterar Data de Registo",
    label: "Data de Registo *",
    kind: "text",
    placeholder: "MM/AAAA",
    pattern: REGISTRATION_DATE_PATTERN,
    patternTitle: "Formato MM/AAAA (mês entre 01 e 12)",
    maxLength: 7,
  },
  mileage: {
    title: "Alterar Quilómetros",
    label: "Quilómetros *",
    kind: "number",
    min: "0",
  },
  fuel: {
    title: "Alterar Combustível",
    label: "Combustível *",
    kind: "select",
    options: FUEL_OPTIONS,
  },
  transmission: {
    title: "Alterar Transmissão",
    label: "Transmissão *",
    kind: "select",
    options: TRANSMISSION_OPTIONS,
  },
  power: {
    title: "Alterar Potência",
    label: "Potência (cv) *",
    kind: "number",
    min: "0",
  },
  displacement: {
    title: "Alterar Cilindrada",
    label: "Cilindrada (cc) *",
    kind: "number",
    min: "0",
    step: "1",
  },
  color: {
    title: "Alterar Cor",
    label: "Cor *",
    kind: "text",
  },
  seats: {
    title: "Alterar Lugares",
    label: "Lugares *",
    kind: "number",
    min: "1",
  },
  body_type: {
    title: "Alterar Carroçaria",
    label: "Carroçaria *",
    kind: "select",
    options: BODY_TYPE_OPTIONS,
  },
  origin: {
    title: "Alterar Origem",
    label: "Origem",
    kind: "select",
    options: ["Nacional", "Importado"],
    allowEmpty: true,
  },
};

function initialSpecValue(car: Car, field: SpecField): string {
  switch (field) {
    case "registration_date":
      return car.registration_date || "";
    case "mileage":
      return String(car.mileage);
    case "fuel":
      return car.fuel;
    case "transmission":
      return car.transmission;
    case "power":
      return String(car.power);
    case "displacement":
      return car.displacement == null ? "" : String(car.displacement);
    case "color":
      return car.color;
    case "seats":
      return String(car.seats);
    case "body_type":
      return car.body_type;
    case "origin":
      return car.origin || "";
  }
}

function PencilTrigger({ label }: { label: string }) {
  return (
    <DialogTrigger asChild>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={label}
        title={label}
        className="h-8 w-8 shrink-0 align-middle text-muted-foreground hover:text-foreground"
      >
        <Pencil aria-hidden="true" className="h-4 w-4" />
      </Button>
    </DialogTrigger>
  );
}

export function EditCarIdentityDialog({ car }: { car: Car }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <PencilTrigger label="Alterar identificação" />
      <DialogContent className="sm:max-w-md">
        {open && <EditCarIdentityForm car={car} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function EditCarIdentityForm({ car, onDone }: { car: Car; onDone: () => void }) {
  const update = useUpdateCar();
  const [make, setMake] = useState(car.make);
  const [model, setModel] = useState(car.model);
  const [version, setVersion] = useState(car.version || "");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (update.isPending) return;
    const formData = new FormData();
    formData.append("make", make.trim());
    formData.append("model", model.trim());
    formData.append("version", version.trim());
    try {
      await update.mutateAsync({ id: car.id, data: formData });
      toast({ title: "Alterações guardadas" });
      onDone();
    } catch (err) {
      toast({ title: "Erro", description: err instanceof Error ? err.message : "Ocorreu um erro.", variant: "destructive" });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Alterar Identificação</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="edit-make">Marca *</Label>
          <Input id="edit-make" value={make} onChange={(e) => setMake(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-model">Modelo *</Label>
          <Input id="edit-model" value={model} onChange={(e) => setModel(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-version">Versão</Label>
          <Input id="edit-version" value={version} onChange={(e) => setVersion(e.target.value)} />
        </div>
      </div>
      <DialogFooter className="gap-2 pt-2">
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={update.isPending}>Fechar</Button>
        </DialogClose>
        <Button type="submit" disabled={update.isPending} className="gap-2">
          {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Guardar
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EditCarPriceDialog({ car }: { car: Car }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <PencilTrigger label="Alterar preço" />
      <DialogContent className="sm:max-w-sm">
        {open && <EditCarPriceForm car={car} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function EditCarPriceForm({ car, onDone }: { car: Car; onDone: () => void }) {
  const update = useUpdateCar();
  const [price, setPrice] = useState(String(car.price));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (update.isPending) return;
    const formData = new FormData();
    formData.append("price", price);
    try {
      await update.mutateAsync({ id: car.id, data: formData });
      toast({ title: "Alterações guardadas" });
      onDone();
    } catch (err) {
      toast({ title: "Erro", description: err instanceof Error ? err.message : "Ocorreu um erro.", variant: "destructive" });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Alterar Preço</DialogTitle>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label htmlFor="edit-price">Preço (€) *</Label>
        <Input
          id="edit-price"
          type="number"
          min="0"
          inputMode="numeric"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
        />
      </div>
      <DialogFooter className="gap-2 pt-2">
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={update.isPending}>Fechar</Button>
        </DialogClose>
        <Button type="submit" disabled={update.isPending} className="gap-2">
          {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Guardar
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EditCarDescriptionDialog({ car }: { car: Car }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <PencilTrigger label="Alterar descrição" />
      <DialogContent className="sm:max-w-lg">
        {open && <EditCarDescriptionForm car={car} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function EditCarDescriptionForm({ car, onDone }: { car: Car; onDone: () => void }) {
  const update = useUpdateCar();
  const [description, setDescription] = useState(car.description || "");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (update.isPending) return;
    const formData = new FormData();
    formData.append("description", description.trim());
    try {
      await update.mutateAsync({ id: car.id, data: formData });
      toast({ title: "Alterações guardadas" });
      onDone();
    } catch (err) {
      toast({ title: "Erro", description: err instanceof Error ? err.message : "Ocorreu um erro.", variant: "destructive" });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Alterar Descrição</DialogTitle>
      </DialogHeader>
      <Textarea
        aria-label="Descrição"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={8}
      />
      <DialogFooter className="gap-2 pt-2">
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={update.isPending}>Fechar</Button>
        </DialogClose>
        <Button type="submit" disabled={update.isPending} className="gap-2">
          {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Guardar
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EditCarFeaturesDialog({ car }: { car: Car }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <PencilTrigger label="Alterar características" />
      <DialogContent className="sm:max-w-lg">
        {open && <EditCarFeaturesForm car={car} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function EditCarFeaturesForm({ car, onDone }: { car: Car; onDone: () => void }) {
  const update = useUpdateCar();
  const [features, setFeatures] = useState<string[]>(car.features);
  const [input, setInput] = useState("");

  const addFeature = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setFeatures((current) => [...current, trimmed]);
    setInput("");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (update.isPending) return;
    const formData = new FormData();
    formData.append("featuresJson", JSON.stringify(features));
    try {
      await update.mutateAsync({ id: car.id, data: formData });
      toast({ title: "Alterações guardadas" });
      onDone();
    } catch (err) {
      toast({ title: "Erro", description: err instanceof Error ? err.message : "Ocorreu um erro.", variant: "destructive" });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Alterar Características</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <div className="flex gap-2">
          <Input
            aria-label="Nova característica"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ex: GPS, Câmara traseira..."
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addFeature();
              }
            }}
          />
          <Button type="button" variant="secondary" onClick={addFeature} aria-label="Adicionar característica">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {features.length > 0 ? (
          <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto pt-1">
            {features.map((feature, index) => (
              <span
                key={`${feature}-${index}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
              >
                {feature}
                <button
                  type="button"
                  onClick={() => setFeatures((current) => current.filter((_, i) => i !== index))}
                  aria-label={`Remover ${feature}`}
                  className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Sem características.</p>
        )}
      </div>
      <DialogFooter className="gap-2 pt-2">
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={update.isPending}>Fechar</Button>
        </DialogClose>
        <Button type="submit" disabled={update.isPending} className="gap-2">
          {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Guardar
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EditCarSpecDialog({
  car,
  field,
  onOpenChange,
}: {
  car: Car;
  field: SpecField | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={field !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        {field && (
          <EditCarSpecForm
            key={field}
            car={car}
            field={field}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditCarSpecForm({
  car,
  field,
  onDone,
}: {
  car: Car;
  field: SpecField;
  onDone: () => void;
}) {
  const update = useUpdateCar();
  const meta = SPEC_META[field];
  const [value, setValue] = useState(() => initialSpecValue(car, field));
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (update.isPending) return;
    const trimmed = meta.kind === "text" ? value.trim() : value;
    if (meta.kind === "select" && !meta.allowEmpty && !trimmed) {
      setError("Selecione uma opção.");
      return;
    }

    const formData = new FormData();
    formData.append(field, trimmed);

    try {
      await update.mutateAsync({ id: car.id, data: formData });
      toast({ title: "Alterações guardadas" });
      onDone();
    } catch (err) {
      toast({ title: "Erro", description: err instanceof Error ? err.message : "Ocorreu um erro.", variant: "destructive" });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{meta.title}</DialogTitle>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label htmlFor={`edit-spec-${field}`}>{meta.label}</Label>
        {meta.kind === "select" ? (
          <Select
            value={meta.allowEmpty ? value || "unknown" : value}
            onValueChange={(next) => {
              setValue(meta.allowEmpty && next === "unknown" ? "" : next);
              setError("");
            }}
          >
            <SelectTrigger id={`edit-spec-${field}`} className={error ? "border-destructive" : undefined}>
              <SelectValue placeholder="Selecionar" />
            </SelectTrigger>
            <SelectContent>
              {meta.allowEmpty && <SelectItem value="unknown">Por confirmar</SelectItem>}
              {(meta.options ?? []).map((option) => (
                <SelectItem key={option} value={option}>{option}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Input
            id={`edit-spec-${field}`}
            type={meta.kind}
            inputMode={meta.kind === "number" ? "numeric" : undefined}
            min={meta.min}
            step={meta.step}
            placeholder={meta.placeholder}
            pattern={meta.pattern}
            title={meta.patternTitle}
            maxLength={meta.maxLength}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
          />
        )}
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
      <DialogFooter className="gap-2 pt-2">
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={update.isPending}>Fechar</Button>
        </DialogClose>
        <Button type="submit" disabled={update.isPending} className="gap-2">
          {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Guardar
        </Button>
      </DialogFooter>
    </form>
  );
}
