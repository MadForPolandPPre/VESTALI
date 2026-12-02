import type { Metadata } from "next";
import Link from "next/link";
import { Construction } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Prevenzione" };

export default function PrevenzionePage() {
  return (
    <>
      <PageHeader title="Prevenzione" />
      <EmptyState
        icon={Construction}
        title="Sezione in arrivo"
        description="Stiamo preparando questa sezione. Intanto trovi i consigli di prevenzione per la tua età nella Home."
        action={
          <Button asChild size="lg">
            <Link href="/home">Vai alla Home</Link>
          </Button>
        }
      />
    </>
  );
}
