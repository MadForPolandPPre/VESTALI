import { NextResponse, type NextRequest } from "next/server";
import { SITE_NAME } from "@/lib/site";
import { withReturnTo } from "@/lib/return-to";
import { createClient } from "@/lib/supabase/server";
import { getItem, isItemCode } from "../../_lib/catalog";
import { formatYearMonth } from "../../_lib/format";
import { buildCalendarFile } from "../../_lib/ics";
import { getBirthDate, getReminder } from "../../_lib/reminders";
import { canAddToCalendar, computeReminder, currentYearMonth } from "../../_lib/schedule";

/**
 * GET /prevenzione/calendario/<item>: downloads a calendar file (.ics) for the user's next date.
 * Only for the logged-in user's own reminder (RLS), and only when the next date is in the future.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ item: string }> }) {
  const { item: code } = await params;
  const back = new URL("/prevenzione", request.url);
  if (!isItemCode(code)) return NextResponse.redirect(back);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL(withReturnTo("/accedi", "/prevenzione"), request.url));

  const [lastDone, birthDate] = await Promise.all([
    getReminder(supabase, user.id, code),
    getBirthDate(supabase, user.id),
  ]);
  back.hash = code;
  if (!lastDone) return NextResponse.redirect(back);

  const item = getItem(code);
  const view = computeReminder(item, lastDone, currentYearMonth(), birthDate);
  if (!canAddToCalendar(view)) return NextResponse.redirect(back);

  const what = item.group === "screening" ? `${item.title} (screening)` : item.title;
  const description = [
    `Promemoria da ${SITE_NAME}. ${item.title}: secondo il calendario nazionale, il prossimo appuntamento è previsto per ${formatYearMonth(view.next)}.`,
    item.group === "screening"
      ? "Di solito la ASL invia una lettera di invito. Se non l’hai ricevuta, chiedi alla tua ASL o al medico di famiglia."
      : "Chiedi al medico di famiglia, in farmacia o alla ASL dove farlo.",
    "Queste informazioni non sostituiscono il parere del medico.",
    `Fonte: ${item.source.url}`,
  ].join("\n");

  const file = buildCalendarFile({
    uid: `prevenzione-${code}-${view.next.year}${String(view.next.month).padStart(2, "0")}@${request.nextUrl.hostname}`,
    date: view.next,
    summary: `Promemoria: ${what}`,
    description,
    url: new URL(`/prevenzione#${code}`, request.url).toString(),
    productName: SITE_NAME,
  });

  return new NextResponse(file, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="promemoria-${code}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
