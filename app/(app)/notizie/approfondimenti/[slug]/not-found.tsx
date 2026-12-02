import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export default function ApprofondimentoNotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Approfondimento non trovato"
      description="Forse il link è vecchio o la pagina è stata tolta."
      action={
        <Button asChild>
          <Link href="/notizie">Torna alle notizie</Link>
        </Button>
      }
    />
  );
}
