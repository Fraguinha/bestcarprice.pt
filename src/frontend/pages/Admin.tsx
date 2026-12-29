import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";
import { useCars, useUpdateCar } from "@/hooks/use-api";
import AdminPanel from "@/components/admin/AdminPanel";
import CarEditorDialog from "@/components/admin/CarEditorDialog";
import CreateCarDialog from "@/components/admin/CreateCarDialog";
import ToggleCarSoldDialog from "@/components/admin/ToggleCarSoldDialog";
import RemoveCarDialog from "@/components/admin/RemoveCarDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { formatPrice, formatMileage, getImageUrl, registrationMonth } from "@/lib/utils";
import {
  ArrowRight,
  Camera,
  Car as CarIcon,
  ExternalLink,
  Loader2,
  Pencil,
  Search,
  Star,
  X,
} from "lucide-react";
import type { Car } from "@/types/car";

type StatusFilter = "all" | "available" | "sold" | "featured";
type SortOption = "recent" | "price_asc" | "price_desc" | "registration_desc";

function compareKnownFirst(a: number, b: number, descending = false): number {
  if (a === 0) return b === 0 ? 0 : 1;
  if (b === 0) return -1;
  return descending ? b - a : a - b;
}

function sortAdminCars(cars: Car[], sort: SortOption): Car[] {
  return [...cars].sort((a, b) => {
    if (a.sold !== b.sold) return a.sold ? 1 : -1;

    switch (sort) {
      case "price_asc":
        return compareKnownFirst(a.price, b.price);
      case "price_desc":
        return compareKnownFirst(a.price, b.price, true);
      case "registration_desc": {
        const aMonth = registrationMonth(a.registration_date);
        const bMonth = registrationMonth(b.registration_date);
        if (aMonth === null) return bMonth === null ? 0 : 1;
        return bMonth === null ? -1 : bMonth - aMonth;
      }
      case "recent":
      default:
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
  });
}

export default function Admin() {
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { data: cars, isLoading: carsLoading } = useCars();
  const updateCarMutation = useUpdateCar();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("recent");
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [editingCar, setEditingCar] = useState<Car | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/login", { replace: true });
    }
  }, [authLoading, user, navigate]);

  const counts = useMemo(() => {
    const list = cars ?? [];
    return {
      all: list.length,
      available: list.filter((c) => !c.sold).length,
      sold: list.filter((c) => c.sold).length,
      featured: list.filter((c) => c.featured).length,
    };
  }, [cars]);

  const filteredCars = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = (cars ?? []).filter((car) => {
      if (statusFilter === "available" && car.sold) return false;
      if (statusFilter === "sold" && !car.sold) return false;
      if (statusFilter === "featured" && !car.featured) return false;
      if (!query) return true;
      const haystack = `${car.make} ${car.model} ${car.version || ""} ${car.fuel} ${car.registration_date || ""}`.toLowerCase();
      return haystack.includes(query);
    });
    return sortAdminCars(list, sortBy);
  }, [cars, search, statusFilter, sortBy]);

  if (authLoading || !user) return null;

  const toggleFeatured = async (car: Car) => {
    if (togglingId !== null) return;
    setTogglingId(car.id);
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
    } finally {
      setTogglingId(null);
    }
  };

  const statItems: Array<{ key: StatusFilter; label: string; value: number; accent?: string }> = [
    { key: "all", label: "Total", value: counts.all },
    { key: "available", label: "Disponíveis", value: counts.available, accent: "text-emerald-600 dark:text-emerald-400" },
    { key: "sold", label: "Vendidas", value: counts.sold, accent: "text-destructive" },
    { key: "featured", label: "Destaques", value: counts.featured, accent: "text-amber-500" },
  ];

  const hasActiveFilters = search.trim() !== "" || statusFilter !== "all";

  return (
    <div className="container max-w-6xl space-y-6 py-6 md:py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Inventário</h1>
        <p className="text-sm text-muted-foreground">
          {counts.all} {counts.all === 1 ? "viatura registada" : "viaturas registadas"}
        </p>
      </div>

      <AdminPanel>
        <CreateCarDialog />
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link to="/inventory">
            Ver catálogo
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </Button>
      </AdminPanel>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {statItems.map((item) => {
          const active = statusFilter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              aria-pressed={active}
              className={`rounded-xl border p-4 text-left transition-all ${
                active
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border/60 bg-card hover:border-border hover:bg-muted/50"
              }`}
            >
              <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
              <p className={`mt-1 text-2xl font-bold ${item.accent || ""}`}>{item.value}</p>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar marca, modelo ou versão..."
            className="pl-9 pr-9"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Limpar pesquisa"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
          <SelectTrigger className="w-full sm:w-48" aria-label="Ordenar viaturas">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">Mais recentes</SelectItem>
            <SelectItem value="price_asc">Preço crescente</SelectItem>
            <SelectItem value="price_desc">Preço decrescente</SelectItem>
            <SelectItem value="registration_desc">Ano decrescente</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {carsLoading && (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      )}

      {!carsLoading && counts.all === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card/50 px-6 py-16 text-center">
          <CarIcon className="mb-3 h-10 w-10 text-muted-foreground" />
          <p className="mb-4 font-medium">Nenhuma viatura registada</p>
          <CreateCarDialog size="default" />
        </div>
      )}

      {!carsLoading && counts.all > 0 && filteredCars.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card/50 px-6 py-12 text-center">
          <p className="text-muted-foreground">Nenhuma viatura corresponde aos filtros.</p>
          {hasActiveFilters && (
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
              className="mt-3"
            >
              Limpar filtros
            </Button>
          )}
        </div>
      )}

      {!carsLoading && filteredCars.length > 0 && (
        <div className="space-y-3">
          {filteredCars.map((car) => {
            const busy = togglingId === car.id;
            return (
              <div
                key={car.id}
                className="rounded-xl border border-border/60 bg-card p-3 shadow-sm transition-colors hover:border-border md:p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    to={`/car/${car.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-lg bg-muted md:w-28">
                      {car.images.length > 0 ? (
                        <img
                          src={getImageUrl(car.images[0]!, "thumb")}
                          alt={`${car.make} ${car.model}`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                          Sem foto
                        </div>
                      )}
                      {car.featured && (
                        <span className="absolute left-1.5 top-1.5 rounded-full bg-black/70 p-1">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        </span>
                      )}
                      {car.images.length > 0 && (
                        <span className="absolute bottom-1 right-1 inline-flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                          <Camera className="h-2.5 w-2.5" />
                          {car.images.length}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-foreground md:text-base">
                        {car.make} {car.model} {car.version || ""}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground md:text-sm">
                        {car.registration_date || "Registo p/ confirmar"} · {formatMileage(car.mileage)} · {car.fuel}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-primary md:text-base">{formatPrice(car.price)}</span>
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            car.sold
                              ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          }`}
                        >
                          {car.sold ? "Vendido" : "Disponível"}
                        </span>
                      </div>
                    </div>
                  </Link>

                  <div className="flex items-center justify-end gap-1.5 border-t border-border/50 pt-2.5 sm:shrink-0 sm:border-t-0 sm:pt-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-9 w-9"
                      onClick={() => toggleFeatured(car)}
                      disabled={busy}
                      aria-pressed={car.featured}
                      aria-label={car.featured ? `Remover ${car.make} ${car.model} dos destaques` : `Destacar ${car.make} ${car.model}`}
                      title={car.featured ? "Remover dos destaques" : "Destacar viatura"}
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Star className={`h-4 w-4 ${car.featured ? "fill-amber-400 text-amber-400" : ""}`} />}
                    </Button>
                    <ToggleCarSoldDialog car={car} size="icon" className="h-9 w-9" />
                    <Button asChild variant="outline" size="icon" className="h-9 w-9" title="Ver página">
                      <Link to={`/car/${car.id}`} aria-label={`Ver ${car.make} ${car.model}`}>
                        <ExternalLink className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-9 w-9"
                      onClick={() => setEditingCar(car)}
                      aria-label={`Editar ${car.make} ${car.model}`}
                      title="Editar viatura"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <RemoveCarDialog car={car} size="icon" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CarEditorDialog open={editingCar !== null} onOpenChange={(open) => { if (!open) setEditingCar(null); }} car={editingCar} />
    </div>
  );
}
