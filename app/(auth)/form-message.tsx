import { CircleAlert } from "lucide-react";

/** Error message under a field. Uses the warning style: red is reserved for emergencies. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 flex items-start gap-2 font-bold text-warning-strong">
      <CircleAlert aria-hidden="true" className="mt-1 size-5 shrink-0" />
      {message}
    </p>
  );
}

/** Message about the whole form, announced to screen readers. */
export function FormAlert({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div role="alert" className="mb-6 flex gap-3 rounded-lg border-2 border-warning bg-warning-soft p-4">
      <CircleAlert aria-hidden="true" className="mt-1 size-6 shrink-0 text-warning-strong" />
      <div>
        {title && <p className="font-bold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
