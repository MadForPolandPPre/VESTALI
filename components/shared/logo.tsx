import { cn } from "@/lib/utils";

/**
 * Vestali logo mark: Vesta's flame on a hearth, in the wellness palette.
 * Same drawing as the browser tab icon (app/icon.svg). Decorative: always place the site name next to it.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={cn("size-10 shrink-0", className)}>
      <rect width="64" height="64" rx="14" className="fill-primary" />
      <g transform="translate(0 -1)">
        <path
          className="fill-primary-foreground"
          d="M32 8C40.5 17.5 46 25.5 46 34C46 42 39.8 47.5 32 47.5C24.2 47.5 18 42 18 34C18 28.5 20.6 24 24.5 20C24.8 24.7 26.6 27.9 29.6 29.3C28 22.3 29 14.5 32 8Z"
        />
        <path
          className="fill-secondary"
          d="M32.6 27.5C36.9 32.1 39 35.9 39 39.5C39 43.4 36 46 32.3 46C28.6 46 25.8 43.4 25.8 39.9C25.8 35.7 28.8 31.7 32.6 27.5Z"
        />
        <path className="fill-primary-foreground" d="M14 51H50C49 56 42 59 32 59C22 59 15 56 14 51Z" />
      </g>
    </svg>
  );
}
