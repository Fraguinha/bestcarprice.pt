import { useRef, useState, type FormEvent } from "react";
import { Loader2, Plus, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import PhotoPicker from "@/components/admin/PhotoPicker";
import UploadProgress from "@/components/admin/UploadProgress";
import { useCreateCar, useUpdateCar } from "@/hooks/use-api";
import { photoPayload, usePhotoPicker } from "@/hooks/use-photo-picker";
import { toast } from "@/hooks/use-toast";
import { BODY_TYPE_OPTIONS, FUEL_OPTIONS, REGISTRATION_DATE_PATTERN, TRANSMISSION_OPTIONS } from "@/lib/constants";
import { getImageUrl } from "@/lib/utils";
import type { CarUploadProgress } from "@/lib/api";
import type { Car } from "@/types/car";

interface CarEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  car: Car | null;
}

export default function CarEditorDialog({ open, onOpenChange, car }: CarEditorDialogProps) {
  const [pending, setPending] = useState(false);

  const handleOpenChange = (value: boolean) => {
    if (!value && pending) return;
    onOpenChange(value);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onInteractOutside={(event) => { if (pending) event.preventDefault(); }}
        onEscapeKeyDown={(event) => { if (pending) event.preventDefault(); }}
        className="flex h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden rounded-none p-0 sm:h-auto sm:max-h-[90dvh] sm:max-w-3xl sm:rounded-xl"
      >
        {open && (
          <CarEditorForm
            key={car ? car.id : "new"}
            car={car}
            onPendingChange={setPending}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CarEditorForm({
  car,
  onPendingChange,
  onDone,
}: {
  car: Car | null;
  onPendingChange: (pending: boolean) => void;
  onDone: () => void;
}) {
  const create = useCreateCar();
  const update = useUpdateCar();
  const photos = usePhotoPicker(() =>
    car
      ? car.images.map((image) => ({
          key: `existing-${image}`,
          preview: getImageUrl(image, "thumb"),
          existing: image,
        }))
      : []
  );
  const submitInFlight = useRef(false);

  const [make, setMake] = useState(car?.make ?? "");
  const [model, setModel] = useState(car?.model ?? "");
  const [version, setVersion] = useState(car?.version ?? "");
  const [registrationDate, setRegistrationDate] = useState(car?.registration_date ?? "");
  const [origin, setOrigin] = useState<string>(car?.origin ?? "");
  const [mileage, setMileage] = useState(car ? String(car.mileage) : "");
  const [fuel, setFuel] = useState(car?.fuel ?? "");
  const [transmission, setTransmission] = useState(car?.transmission ?? "");
  const [power, setPower] = useState(car ? String(car.power) : "");
  const [displacement, setDisplacement] = useState(car?.displacement == null ? "" : String(car.displacement));
  const [color, setColor] = useState(car?.color ?? "");
  const [seats, setSeats] = useState(car ? String(car.seats) : "5");
  const [bodyType, setBodyType] = useState(car?.body_type ?? "");
  const [price, setPrice] = useState(car ? String(car.price) : "");
  const [description, setDescription] = useState(car?.description ?? "");
  const [features, setFeatures] = useState<string[]>(car?.features ?? []);
  const [featureInput, setFeatureInput] = useState("");
  const [featured, setFeatured] = useState(car?.featured ?? false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState<CarUploadProgress | null>(null);
  const isPending = progress !== null;

  const clearError = (field: string) => {
    setFieldErrors((prev) => {
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const addFeature = () => {
    const trimmed = featureInput.trim();
    if (!trimmed) return;
    setFeatures((current) => [...current, trimmed]);
    setFeatureInput("");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitInFlight.current || isPending) return;

    const errors: Record<string, string> = {};
    if (!bodyType) errors.body_type = "Selecione a carroçaria.";
    if (!fuel) errors.fuel = "Selecione o combustível.";
    if (!transmission) errors.transmission = "Selecione a transmissão.";
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstId = errors.body_type ? "car-editor-body-type" : errors.fuel ? "car-editor-fuel" : "car-editor-transmission";
      document.getElementById(firstId)?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast({
        title: "Campos em falta",
        description: "Preencha os campos obrigatórios assinalados.",
        variant: "destructive",
      });
      return;
    }

    submitInFlight.current = true;
    onPendingChange(true);
    setProgress({ phase: "uploading" });

    const formData = new FormData();
    formData.append("make", make.trim());
    formData.append("model", model.trim());
    formData.append("version", version.trim());
    formData.append("registration_date", registrationDate.trim());
    formData.append("origin", origin);
    formData.append("mileage", mileage);
    formData.append("fuel", fuel);
    formData.append("transmission", transmission);
    formData.append("power", power);
    formData.append("displacement", displacement);
    formData.append("color", color.trim());
    formData.append("seats", seats);
    formData.append("body_type", bodyType);
    formData.append("price", price);
    formData.append("description", description.trim());
    formData.append("featured", String(featured));

    const { order, files } = photoPayload(photos.items);
    if (car) {
      formData.append("featuresJson", JSON.stringify(features));
      formData.append("imageOrder", JSON.stringify(order));
    } else {
      features.forEach((f) => formData.append("features", f));
    }
    files.forEach((file) => formData.append("images", file));

    try {
      if (car) {
        await update.mutateAsync({ id: car.id, data: formData, onProgress: setProgress });
        toast({ title: "Viatura atualizada", description: `${make.trim()} ${model.trim()}` });
      } else {
        const created = await create.mutateAsync({ data: formData, onProgress: setProgress });
        toast({ title: "Viatura publicada", description: `${created.make} ${created.model}` });
      }
      onPendingChange(false);
      onDone();
    } catch (err) {
      toast({
        title: "Erro",
        description: err instanceof Error ? err.message : "Ocorreu um erro.",
        variant: "destructive",
      });
    } finally {
      submitInFlight.current = false;
      onPendingChange(false);
      setProgress(null);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <DialogHeader className="shrink-0 border-b border-border/60 px-5 py-4 pr-12 text-left sm:px-6">
        <DialogTitle>{car ? "Editar Viatura" : "Adicionar Viatura"}</DialogTitle>
        {car && (
          <DialogDescription className="truncate">
            {car.make} {car.model}{car.version ? ` ${car.version}` : ""}
          </DialogDescription>
        )}
      </DialogHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
        <fieldset disabled={isPending} className="space-y-6">
          <section className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Identificação</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-make">Marca *</Label>
                <Input id="car-editor-make" value={make} onChange={(e) => setMake(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-model">Modelo *</Label>
                <Input id="car-editor-model" value={model} onChange={(e) => setModel(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-version">Versão</Label>
                <Input id="car-editor-version" value={version} onChange={(e) => setVersion(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-registration-date">Data de Registo *</Label>
                <Input
                  id="car-editor-registration-date"
                  value={registrationDate}
                  onChange={(e) => setRegistrationDate(e.target.value)}
                  placeholder="MM/AAAA"
                  pattern={REGISTRATION_DATE_PATTERN}
                  title="Formato MM/AAAA (mês entre 01 e 12)"
                  maxLength={7}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-origin">Origem</Label>
                <Select value={origin || "unknown"} onValueChange={(v) => setOrigin(v === "unknown" ? "" : v)}>
                  <SelectTrigger id="car-editor-origin"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unknown">Por confirmar</SelectItem>
                    <SelectItem value="Nacional">Nacional</SelectItem>
                    <SelectItem value="Importado">Importado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-body-type">Carroçaria *</Label>
                <Select value={bodyType} onValueChange={(v) => { setBodyType(v); clearError("body_type"); }}>
                  <SelectTrigger id="car-editor-body-type" className={fieldErrors.body_type ? "border-destructive" : undefined}>
                    <SelectValue placeholder="Selecionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {BODY_TYPE_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
                {fieldErrors.body_type && <p className="text-xs text-destructive">{fieldErrors.body_type}</p>}
              </div>
            </div>
          </section>

          <section className="space-y-4 border-t border-border/60 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Especificações</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-mileage">Quilómetros *</Label>
                <Input id="car-editor-mileage" type="number" min="0" inputMode="numeric" value={mileage} onChange={(e) => setMileage(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-fuel">Combustível *</Label>
                <Select value={fuel} onValueChange={(v) => { setFuel(v); clearError("fuel"); }}>
                  <SelectTrigger id="car-editor-fuel" className={fieldErrors.fuel ? "border-destructive" : undefined}>
                    <SelectValue placeholder="Selecionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {FUEL_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
                {fieldErrors.fuel && <p className="text-xs text-destructive">{fieldErrors.fuel}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-transmission">Transmissão *</Label>
                <Select value={transmission} onValueChange={(v) => { setTransmission(v); clearError("transmission"); }}>
                  <SelectTrigger id="car-editor-transmission" className={fieldErrors.transmission ? "border-destructive" : undefined}>
                    <SelectValue placeholder="Selecionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {TRANSMISSION_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
                {fieldErrors.transmission && <p className="text-xs text-destructive">{fieldErrors.transmission}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-power">Potência (cv) *</Label>
                <Input id="car-editor-power" type="number" min="0" inputMode="numeric" value={power} onChange={(e) => setPower(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-displacement">Cilindrada (cc) *</Label>
                <Input id="car-editor-displacement" type="number" min="0" step="1" inputMode="numeric" value={displacement} onChange={(e) => setDisplacement(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-color">Cor *</Label>
                <Input id="car-editor-color" value={color} onChange={(e) => setColor(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-seats">Lugares *</Label>
                <Input id="car-editor-seats" type="number" min="1" inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value)} required />
              </div>
            </div>
          </section>

          <section className="space-y-4 border-t border-border/60 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Preço e Detalhes</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="car-editor-price">Preço (€) *</Label>
                <Input id="car-editor-price" type="number" min="0" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} required />
              </div>
              <div className="flex items-end">
                <label
                  htmlFor="car-editor-featured"
                  className={`flex h-10 w-full cursor-pointer items-center gap-3 rounded-md border px-3 transition-colors ${
                    featured
                      ? "border-amber-400/70 bg-amber-50/70 dark:bg-amber-950/30"
                      : "border-input bg-background hover:bg-muted/50"
                  }`}
                >
                  <Checkbox id="car-editor-featured" checked={featured} onCheckedChange={(checked) => setFeatured(checked === true)} />
                  <Star className={`h-4 w-4 ${featured ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
                  <span className="text-sm font-medium">Viatura em destaque</span>
                </label>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="car-editor-description">Descrição</Label>
              <Textarea id="car-editor-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="car-editor-feature-input">Características</Label>
              <div className="flex gap-2">
                <Input
                  id="car-editor-feature-input"
                  value={featureInput}
                  onChange={(e) => setFeatureInput(e.target.value)}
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
              {features.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {features.map((f, i) => (
                    <span key={`${f}-${i}`} className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                      {f}
                      <button
                        type="button"
                        onClick={() => setFeatures((current) => current.filter((_, idx) => idx !== i))}
                        aria-label={`Remover ${f}`}
                        className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>
        </fieldset>

        <section className="mt-6 space-y-3 border-t border-border/60 pt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Fotografias</h3>
          <PhotoPicker
            items={photos.items}
            onAdd={photos.add}
            onRemove={photos.remove}
            onMove={photos.move}
            disabled={isPending}
          />
          {progress && <UploadProgress progress={progress} hasFiles={photos.items.some((item) => "file" in item)} />}
        </section>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 bg-background px-5 py-3 sm:px-6">
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={isPending}>Fechar</Button>
        </DialogClose>
        <Button type="submit" disabled={isPending} className="gap-2">
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isPending ? (car ? "A guardar…" : "A publicar…") : (car ? "Guardar" : "Publicar")}
        </Button>
      </div>
    </form>
  );
}
