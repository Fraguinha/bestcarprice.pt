import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminPanelProps {
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

export default function AdminPanel({ className, contentClassName, children }: AdminPanelProps) {
  return (
    <section
      aria-labelledby="admin-heading"
      className={cn(
        "rounded-xl border border-dashed border-primary/35 bg-card p-4 shadow-sm",
        className
      )}
    >
      <h2
        id="admin-heading"
        className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground"
      >
        <ShieldCheck aria-hidden="true" className="h-4 w-4 text-primary" />
        Administração
      </h2>
      <div className={cn("flex flex-wrap items-center gap-2", contentClassName)}>{children}</div>
    </section>
  );
}
