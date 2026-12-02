import { Logo } from "@/components/shared/logo";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-10 sm:py-16">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo className="mb-3 size-16" />
        <p className="font-heading text-3xl font-bold text-foreground">{SITE_NAME}</p>
        <p className="mt-1 text-muted-foreground">{SITE_TAGLINE}</p>
      </div>
      <main className="w-full max-w-lg">{children}</main>
    </div>
  );
}
