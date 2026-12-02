import type { Metadata } from "next";
import { Construction } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = { title: "Notizie Salute" };

export default function NotiziePage() {
  return (
    <>
      <PageHeader title="Notizie Salute" />
      <EmptyState icon={Construction} title="In costruzione" description="Questa sezione sarà disponibile presto." />
    </>
  );
}
