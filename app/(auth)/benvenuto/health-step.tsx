"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { HealthEditor } from "@/app/(app)/profilo/salute/health-editor";
import { Button } from "@/components/ui/button";

export function HealthStep() {
  const router = useRouter();
  return (
    <HealthEditor
      hasConsent={false}
      submitLabel="Salva e continua"
      onSaved={() => router.replace("/home")}
      secondaryAction={
        <Button asChild variant="outline" size="lg" className="sm:flex-1">
          <Link href="/home">Salta</Link>
        </Button>
      }
    />
  );
}
