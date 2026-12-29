import { Helmet } from "react-helmet-async";
import { useEffect, useState, type ComponentType } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";
import { useCar, useCars, useUpdateCar } from "@/hooks/use-api";
import { addRecentlyViewed } from "@/lib/recently-viewed";
import ImageGallery from "@/components/ImageGallery";
import CarCard from "@/components/CarCard";
import AdminPanel from "@/components/admin/AdminPanel";
import CarEditorDialog from "@/components/admin/CarEditorDialog";
import ToggleCarSoldDialog from "@/components/admin/ToggleCarSoldDialog";
import RemoveCarDialog from "@/components/admin/RemoveCarDialog";
import {
  EditCarDescriptionDialog,
  EditCarFeaturesDialog,
  EditCarIdentityDialog,
  EditCarPriceDialog,
  EditCarSpecDialog,
  type SpecField,
} from "@/components/admin/EditCarDialogs";
import { toast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPrice, formatMileage, formatPower, formatDisplacement, registrationMonth } from "@/lib/utils";
import { SITE } from "@/lib/constants";
import { ArrowLeft, ArrowRight, Calendar, Fuel, Gauge, Palette, Globe, Car, Share2, Pencil, Star, Loader2 } from "lucide-react";
import { CarSeat, Engine, Piston, Transmission, WhatsApp } from "@/components/icons";

export default function CarDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data: car, isLoading, error } = useCar(Number(id) || 0);
  const { data: allCars } = useCars();
  const updateCarMutation = useUpdateCar();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingSpec, setEditingSpec] = useState<SpecField | null>(null);

  useEffect(() => {
    if (car) addRecentlyViewed(car.id);
  }, [car]);

  const similarCars = (() => {
    if (!car || !allCars) return [];
    const carRegistrationMonth = registrationMonth(car.registration_date);
    const score = (c: typeof car) => {
      let s = 0;
      if (c.body_type === car.body_type) s += 3;
      if (c.fuel === car.fuel) s += 2;
      if (c.transmission === car.transmission) s += 1;
      if (c.make === car.make) s += 2;
      if (car.price > 0 && c.price > 0) {
        const priceDiff = Math.abs(c.price - car.price) / car.price;
        if (priceDiff <= 0.3) s += 3;
        else if (priceDiff <= 0.5) s += 1;
      }
      if (carRegistrationMonth !== null) {
        const candidateRegistrationMonth = registrationMonth(c.registration_date);
        if (candidateRegistrationMonth !== null) {
          const monthDiff = Math.abs(candidateRegistrationMonth - carRegistrationMonth);
          if (monthDiff <= 36) s += 2;
          else if (monthDiff <= 60) s += 1;
        }
      }
      return s;
    };
    return allCars
      .filter((c) => !c.sold && c.id !== car.id && (car.transmission === "Manual" || c.transmission === car.transmission))
      .map((c) => ({ car: c, score: score(c) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.car);
  })();

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${car!.make} ${car!.model}`, url });
      } catch {
        return;
      }
    } else {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copiado!" });
    }
  };

  const handleToggleFeatured = async () => {
    if (!car || updateCarMutation.isPending) return;
    const formData = new FormData();
    formData.append("featured", String(!car.featured));
    try {
      const updated = await updateCarMutation.mutateAsync({ id: car.id, data: formData });
      toast({ title: updated.featured ? "Viatura destacada" : "Destaque removido" });
    } catch (err) {
      toast({
        title: "Erro",
        description: err instanceof Error ? err.message : "Não foi possível atualizar a viatura.",
        variant: "destructive",
      });
    }
  };

  const openSpecEditor = (field: SpecField) => {
    setEditingSpec(field);
  };

  if (isLoading) {
    return (
      <div>
        <div className="w-full aspect-[3/2] md:aspect-[2/1] bg-muted animate-pulse md:mx-auto md:mt-6 md:max-w-5xl md:rounded-xl" />
        <div className="container py-8 animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-64" />
          <div className="h-6 bg-muted rounded w-48" />
          <div className="h-10 bg-muted rounded w-32" />
        </div>
      </div>
    );
  }

  if (error || !car) {
    return (
      <div className="container py-16 text-center">
        <p className="text-lg text-muted-foreground">Viatura não encontrada.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/inventory">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Link>
        </Button>
      </div>
    );
  }

  const authenticated = Boolean(user);

  const specs: Array<{ field: SpecField; icon: ComponentType<{ className?: string }>; label: string; value: string }> = [
    { field: "registration_date", icon: Calendar, label: "Data de Registo", value: car.registration_date || "Por confirmar" },
    { field: "mileage", icon: Gauge, label: "Quilómetros", value: formatMileage(car.mileage) },
    { field: "fuel", icon: Fuel, label: "Combustível", value: car.fuel },
    { field: "transmission", icon: Transmission, label: "Transmissão", value: car.transmission },
    { field: "power", icon: Engine, label: "Potência", value: formatPower(car.power) },
    { field: "displacement", icon: Piston, label: "Cilindrada", value: car.displacement !== null ? formatDisplacement(car.displacement) : "Por confirmar" },
    { field: "color", icon: Palette, label: "Cor", value: car.color },
    { field: "seats", icon: CarSeat, label: "Lugares", value: String(car.seats) },
    { field: "body_type", icon: Car, label: "Carroçaria", value: car.body_type },
    { field: "origin", icon: Globe, label: "Origem", value: car.origin || "Por confirmar" },
  ];

  return (
    <div>
      <Helmet>
        <title>{car.make} {car.model} {car.version || ""} | Best Car Price</title>
        <meta name="description" content={`${car.make} ${car.model} ${car.registration_date ? `Data de Registo ${car.registration_date}` : "Data de Registo por confirmar"} - ${car.fuel} ${car.transmission} ${car.power === 0 ? formatPower(car.power) : `${car.power}cv`}`} />
        <meta property="og:image" content={car.images.length > 0 ? `/api/images/${car.images[0]}` : ""} />
      </Helmet>
      <div className="relative w-full bg-muted md:mx-auto md:mt-6 md:max-w-5xl md:overflow-hidden md:rounded-xl">
        <ImageGallery images={car.images} alt={`${car.make} ${car.model}`} fullWidth />
        {car.sold && (
          <span className="absolute top-4 right-4 z-10 rounded-md bg-destructive px-4 py-2 text-base font-bold uppercase tracking-wide text-destructive-foreground shadow-md pointer-events-none md:right-8">
            Vendido
          </span>
        )}
      </div>

      <div className="container py-8">
        <Link
          to="/inventory"
          className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar às viaturas
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:items-start">
          <div className="order-2 lg:order-none lg:col-span-2 space-y-8">
            <div>
              <div className="flex items-center gap-2 mb-2">
                {car.featured && <Badge variant="secondary">Destaque</Badge>}
                {car.sold && <Badge variant="destructive">Vendido</Badge>}
              </div>
              <h1 className="text-3xl md:text-4xl font-bold flex flex-wrap items-center gap-2">
                <span>{car.make} {car.model}</span>
                {authenticated && <EditCarIdentityDialog car={car} />}
              </h1>
              {car.version && <p className="text-lg text-muted-foreground mt-1">{car.version}</p>}
              <div className="flex items-center justify-between mt-4 gap-2">
                <p className="text-3xl font-bold text-primary flex items-center gap-2">
                  <span>{formatPrice(car.price)}</span>
                  {authenticated && <EditCarPriceDialog car={car} />}
                </p>
                <Button variant="outline" size="icon" onClick={handleShare} aria-label="Partilhar viatura">
                  <Share2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {specs.map((spec) =>
                authenticated ? (
                  <button
                    key={spec.field}
                    type="button"
                    onClick={() => openSpecEditor(spec.field)}
                    className="bg-card rounded-xl p-4 shadow-sm text-center transition-all hover:ring-1 hover:ring-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <spec.icon className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground mb-1">{spec.label}</p>
                    <p className="text-sm font-semibold">{spec.value}</p>
                  </button>
                ) : (
                  <div key={spec.field} className="bg-card rounded-xl p-4 shadow-sm text-center">
                    <spec.icon className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground mb-1">{spec.label}</p>
                    <p className="text-sm font-semibold">{spec.value}</p>
                  </div>
                )
              )}
            </div>

            {(car.description || authenticated) && (
              <div>
                <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                  <span>Descrição</span>
                  {authenticated && <EditCarDescriptionDialog car={car} />}
                </h2>
                <p className={`whitespace-pre-line leading-relaxed ${car.description ? "text-muted-foreground" : "text-sm italic text-muted-foreground"}`}>
                  {car.description || "Sem descrição."}
                </p>
              </div>
            )}

            {(car.features.length > 0 || authenticated) && (
              <div>
                <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                  <span>Características</span>
                  {authenticated && <EditCarFeaturesDialog car={car} />}
                </h2>
                {car.features.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {car.features.map((feature, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm">
                        <div className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                        {feature}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm italic text-muted-foreground">Sem características.</p>
                )}
              </div>
            )}
          </div>

          <aside className="contents lg:block lg:sticky lg:top-20 lg:space-y-6">
            {authenticated && (
              <AdminPanel className="order-1 lg:order-none p-6" contentClassName="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditorOpen(true)}
                  className="h-9 w-full justify-center gap-1.5 whitespace-nowrap px-2.5"
                >
                  <Pencil aria-hidden="true" className="h-4 w-4 shrink-0" />
                  Editar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleToggleFeatured}
                  disabled={updateCarMutation.isPending}
                  aria-pressed={car.featured}
                  className={`h-9 w-full justify-center gap-1.5 whitespace-nowrap px-2.5 ${
                    car.featured
                      ? "border-amber-400/60 text-amber-600 hover:bg-amber-50 hover:text-amber-700 dark:text-amber-400 dark:hover:bg-amber-950/40"
                      : ""
                  }`}
                >
                  {updateCarMutation.isPending ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  ) : (
                    <Star className={`h-4 w-4 shrink-0 ${car.featured ? "fill-amber-400 text-amber-400" : ""}`} />
                  )}
                  {car.featured ? "Destacado" : "Destacar"}
                </Button>
                <ToggleCarSoldDialog car={car} compact className="h-9 w-full justify-center" />
                <RemoveCarDialog car={car} variant="outline" redirectTo="/inventory" className="h-9 w-full justify-center" />
              </AdminPanel>
            )}

            <div className="order-3 lg:order-none bg-card rounded-xl shadow-sm p-6 space-y-4">
              {car.sold ? (
                <>
                  <h3 className="font-semibold text-destructive">Esta viatura foi vendida</h3>
                  <p className="text-sm text-muted-foreground">
                    Esta viatura já não está disponível. Explore as outras viaturas do nosso inventário.
                  </p>
                  <Link
                    to="/inventory"
                    className="flex items-center justify-center gap-2 w-full bg-primary hover:bg-primary/90 text-primary-foreground font-medium py-3 rounded-lg transition-colors"
                  >
                    Ver outras viaturas
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              ) : (
                <>
                  <h3 className="font-semibold">Interessado nesta viatura?</h3>
                  <p className="text-sm text-muted-foreground">
                    Entre em contacto connosco para mais informações ou para agendar um test drive.
                  </p>
                  <a
                    href={`${SITE.whatsapp}?text=${encodeURIComponent(`Olá, estou interessado na viatura ${car.make} ${car.model} ${car.version || ""} (${car.registration_date ? `Registo ${car.registration_date}` : "Data de Registo por confirmar"}).${car.price === 0 ? " Gostaria de saber o preço." : ""}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full bg-[#25D366] hover:bg-[#20BA5C] text-white font-medium py-3 rounded-lg transition-colors"
                  >
                    <WhatsApp className="h-5 w-5" />
                    {car.price === 0 ? "Consultar preço via WhatsApp" : "Contactar via WhatsApp"}
                  </a>
                  <a
                    href={SITE.phoneHref}
                    className="flex items-center justify-center gap-2 w-full bg-primary hover:bg-primary/90 text-primary-foreground font-medium py-3 rounded-lg transition-colors"
                  >
                    Ligar {SITE.phone}
                  </a>
                </>
              )}
            </div>
          </aside>
        </div>

        {similarCars.length > 0 && (
          <div className="mt-12">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold">Viaturas semelhantes</h2>
              <Link to="/inventory" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Ver todo o inventário
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {similarCars.map((c) => (
                <CarCard key={c.id} car={c} />
              ))}
            </div>
          </div>
        )}
      </div>

      {authenticated && (
        <>
          <CarEditorDialog open={editorOpen} onOpenChange={setEditorOpen} car={car} />
          <EditCarSpecDialog
            car={car}
            field={editingSpec}
            onOpenChange={(open) => { if (!open) setEditingSpec(null); }}
          />
        </>
      )}
    </div>
  );
}
