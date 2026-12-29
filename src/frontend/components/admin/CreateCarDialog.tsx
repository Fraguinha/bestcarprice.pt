import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import CarEditorDialog from "@/components/admin/CarEditorDialog";

interface CreateCarDialogProps {
  size?: "sm" | "default" | "lg";
}

export default function CreateCarDialog({ size = "sm" }: CreateCarDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" size={size} className="gap-1.5" onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" className="h-4 w-4" />
        Adicionar viatura
      </Button>
      <CarEditorDialog open={open} onOpenChange={setOpen} car={null} />
    </>
  );
}
