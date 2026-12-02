"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { HealthEditor } from "@/app/(app)/profilo/salute/health-editor";
import { Button } from "@/components/ui/button";

/** After step 3 (saved or skipped), go to returnTo: the page the guest came from, or /home. */
export function HealthStep({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  return (
    <HealthEditor
      hasConsent={false}
      submitLabel="Salva e continua"
      onSaved={() => router.replace(returnTo)}
      secondaryAction={
        <Button asChild variant="outline" size="lg" className="sm:flex-1">
          <Link href={returnTo}>Salta</Link>
        </Button>
      }
    />
  );
}
