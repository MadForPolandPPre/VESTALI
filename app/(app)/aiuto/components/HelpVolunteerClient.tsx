"use client";

import { useMemo, useState, useTransition } from "react";
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  HandHeart,
  HeartHandshake,
  LifeBuoy,
  List,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  UserX,
} from "lucide-react";
import { Card } from "@/components/shared/card";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  acceptTermsAndConditions,
  blockCommunityUser,
  createAssistanceRequest,
  dismissNotification,
  resolveModerationReport,
  respondToOffer,
  saveVolunteerProfile,
  sendChatMessage,
  submitModerationReport,
  submitVolunteerOffer,
  transitionRequestStatus,
  unblockCommunityUser,
  updateOpenRequest,
} from "../actions";
import {
  evaluateRequestForVolunteer,
  resolveApproxCoordinates,
} from "../lib/matching";
import { CURRENT_TERMS_VERSION } from "../lib/terms";
import {
  CATEGORY_LABELS,
  DAY_OPTIONS,
  EXCLUSION_OPTIONS,
  SCOPE_LABELS,
  STATUS_LABELS,
  TIME_SLOT_OPTIONS,
  URGENCY_LABELS,
  VERIFICATION_BADGES,
  type AssistanceCategory,
  type DiscoverableRequest,
  type RequestUrgency,
  type ScheduleMode,
  type VerificationLevel,
  type VisibilityScope,
  type VolunteerProfile,
} from "../lib/types";
import { RequestMapView } from "./RequestMapView";
import { TermsModal } from "./TermsModal";

interface HelpVolunteerClientProps {
  currentUser: {
    id: string;
    full_name: string | null;
    city: string | null;
    country_code: string;
    timezone: string;
    is_moderator: boolean;
    terms_accepted_version: string | null;
    terms_accepted_at: string | null;
  };
  requests: DiscoverableRequest[];
  volunteerProfile: VolunteerProfile | null;
  myOffers: any[];
  incomingOffers: any[];
  conversations: any[];
  notifications: any[];
  blockedUsers: any[];
  moderationReports: any[];
}

type MainTab = "discover" | "my_requests" | "volunteer" | "messages" | "safety";

export function HelpVolunteerClient({
  currentUser,
  requests,
  volunteerProfile,
  myOffers,
  incomingOffers,
  conversations,
  notifications,
  blockedUsers,
  moderationReports,
}: HelpVolunteerClientProps) {
  const [activeTab, setActiveTab] = useState<MainTab>("discover");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Terms & Conditions state
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [acceptedTermsVersion, setAcceptedTermsVersion] = useState<string | null>(
    currentUser.terms_accepted_version
  );
  const [acceptedTermsAt, setAcceptedTermsAt] = useState<string | null>(
    currentUser.terms_accepted_at
  );
  const hasAcceptedCurrentTerms = acceptedTermsVersion === CURRENT_TERMS_VERSION;
  const [reqAcceptTerms, setReqAcceptTerms] = useState(hasAcceptedCurrentTerms);
  const [volAcceptTerms, setVolAcceptTerms] = useState(hasAcceptedCurrentTerms);

  // Create / Edit Request modal state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingReq, setEditingReq] = useState<DiscoverableRequest | null>(null);

  // Selected request detail drawer/panel
  const [selectedRequest, setSelectedRequest] = useState<DiscoverableRequest | null>(null);
  const [offerMessage, setOfferMessage] = useState("");

  // Discovery filters
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [categoryFilter, setCategoryFilter] = useState<AssistanceCategory | "all">("all");
  const [urgencyFilter, setUrgencyFilter] = useState<RequestUrgency | "all">("all");
  const [scopeFilter, setScopeFilter] = useState<VisibilityScope | "all">("all");
  const [radiusKm, setRadiusKm] = useState<number>(volunteerProfile?.max_radius_km ?? 20);
  // Empty search: the next wider radius to offer (none once the widest is selected).
  const widerRadiusKm = radiusKm < 100 ? 100 : radiusKm < 250 ? 250 : null;
  const [customCity, setCustomCity] = useState<string>(
    volunteerProfile?.preferred_city ?? currentUser.city ?? "Roma"
  );
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Create request form fields
  const [reqTitle, setReqTitle] = useState("");
  const [reqDescription, setReqDescription] = useState("");
  const [reqCategory, setReqCategory] = useState<AssistanceCategory>("everyday");
  const [reqTags, setReqTags] = useState<string[]>([]);
  const [reqScheduleMode, setReqScheduleMode] = useState<ScheduleMode>("immediate");
  const [reqUrgency, setReqUrgency] = useState<RequestUrgency>("immediate");
  const [reqScheduledFor, setReqScheduledFor] = useState(() => {
    const d = new Date(Date.now() + 3600 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [reqExpiresHours, setReqExpiresHours] = useState(48);
  const [reqScope, setReqScope] = useState<VisibilityScope>("local");
  const [reqCity, setReqCity] = useState(currentUser.city ?? "Roma");
  const [reqCountry, setReqCountry] = useState(currentUser.country_code || "IT");
  const [reqArea, setReqArea] = useState("");
  const [reqPrivateAddress, setReqPrivateAddress] = useState("");
  const [reqNotes, setReqNotes] = useState("");
  const [reqAllowMultiple, setReqAllowMultiple] = useState(false);

  // Volunteer configuration state
  const [volActive, setVolActive] = useState(volunteerProfile?.is_active ?? false);
  const [volPaused, setVolPaused] = useState(volunteerProfile?.is_paused ?? false);
  const [volCategories, setVolCategories] = useState<AssistanceCategory[]>(
    volunteerProfile?.categories ?? ["everyday"]
  );
  const [volExclusions, setVolExclusions] = useState<string[]>(
    volunteerProfile?.exclusions ?? []
  );
  const [volExclusionNotes, setVolExclusionNotes] = useState(
    volunteerProfile?.exclusion_notes ?? ""
  );
  const [volCity, setVolCity] = useState(
    volunteerProfile?.preferred_city ?? currentUser.city ?? ""
  );
  const [volCountry, setVolCountry] = useState(
    volunteerProfile?.preferred_country ?? currentUser.country_code ?? "IT"
  );
  const [volRadius, setVolRadius] = useState(volunteerProfile?.max_radius_km ?? 10);
  const [volIntercity, setVolIntercity] = useState(volunteerProfile?.allow_intercity ?? false);
  const [volRemote, setVolRemote] = useState(volunteerProfile?.allow_remote ?? true);
  const [volInternational, setVolInternational] = useState(
    volunteerProfile?.allow_international_remote ?? false
  );
  const [volDays, setVolDays] = useState<string[]>(volunteerProfile?.preferred_days ?? []);
  const [volSlots, setVolSlots] = useState<string[]>(
    volunteerProfile?.preferred_time_slots ?? []
  );
  const [volNotes, setVolNotes] = useState(volunteerProfile?.availability_notes ?? "");

  // Messaging state
  const [activeConvId, setActiveConvId] = useState<string | null>(
    conversations[0]?.id ?? null
  );
  const [chatText, setChatText] = useState("");

  // Safety / Report modal state
  const [reportTarget, setReportTarget] = useState<{
    type: "user" | "request" | "conversation";
    userId?: string;
    requestId?: string;
    conversationId?: string;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState<
    | "inappropriate_behavior"
    | "harassment"
    | "fraudulent_activity"
    | "unsafe_conduct"
    | "misleading_request"
    | "medical_boundary_violation"
    | "other"
  >("unsafe_conduct");
  const [reportDetails, setReportDetails] = useState("");

  const referenceCenter = useMemo(() => {
    const resolved = geoCoords ?? resolveApproxCoordinates(customCity) ?? { lat: 41.9028, lng: 12.4964 };
    return { ...resolved, city: customCity, radiusKm };
  }, [geoCoords, customCity, radiusKm]);

  // Active discoverable requests (hide expired requests older than 24h; mark recently expired <24h)
  const discoverableList = useMemo(() => {
    const now = Date.now();
    const twentyFourHoursMs = 24 * 3600 * 1000;

    return requests
      .filter((r) => r.requester_id !== currentUser.id)
      .filter((r) => !["completed", "cancelled", "accepted", "in_progress"].includes(r.effective_status))
      .filter((r) => {
        const exp = new Date(r.expires_at).getTime();
        if (r.effective_status === "expired" || exp <= now) {
          return now - exp <= twentyFourHoursMs;
        }
        return true;
      })
      .map((r) => {
        const match = evaluateRequestForVolunteer(r, volunteerProfile, referenceCenter);
        return {
          ...r,
          distance_km: match.distanceKm,
          match_score: match.score,
          match_reasons: match.reasons,
          _eligible: match.eligible,
        };
      })
      .filter((r) => {
        if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
        if (urgencyFilter !== "all" && r.urgency !== urgencyFilter) return false;
        if (scopeFilter !== "all" && r.visibility_scope !== scopeFilter) return false;
        if (volunteerProfile?.is_active && !volunteerProfile.is_paused && !r._eligible) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0));
  }, [
    requests,
    currentUser.id,
    volunteerProfile,
    referenceCenter,
    categoryFilter,
    urgencyFilter,
    scopeFilter,
  ]);

  const myOwnRequests = useMemo(
    () => requests.filter((r) => r.requester_id === currentUser.id),
    [requests, currentUser.id]
  );

  const unreadMessagesCount = useMemo(() => {
    return conversations.reduce((acc, c) => {
      const unread = (c.messages ?? []).filter(
        (m: any) => m.sender_id !== currentUser.id && !m.read_at
      ).length;
      return acc + unread;
    }, 0);
  }, [conversations, currentUser.id]);

  function handleRequestGeolocation() {
    if (!navigator.geolocation) {
      setFeedback({ type: "err", text: "Geolocalizzazione non supportata dal browser." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Round to 2 decimals (~1.1 km precision) to preserve residential privacy
        setGeoCoords({
          lat: Math.round(pos.coords.latitude * 100) / 100,
          lng: Math.round(pos.coords.longitude * 100) / 100,
        });
        setFeedback({
          type: "ok",
          text: "Posizione approssimativa aggiornata tramite browser.",
        });
      },
      () => {
        setFeedback({
          type: "err",
          text: "Permesso posizione non concesso. Puoi comunque inserire la città manualmente.",
        });
      }
    );
  }

  function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createAssistanceRequest({
        title: reqTitle,
        description: reqDescription,
        category: reqCategory,
        required_tags: reqTags,
        urgency: reqScheduleMode === "immediate" ? "immediate" : reqUrgency,
        schedule_mode: reqScheduleMode,
        scheduled_for: reqScheduledFor,
        expires_hours: reqExpiresHours,
        visibility_scope: reqScope,
        city: reqCity,
        country_code: reqCountry,
        timezone: currentUser.timezone || "Europe/Rome",
        approximate_area: reqArea,
        private_address: reqPrivateAddress,
        additional_notes: reqNotes,
        allow_multiple_volunteers: reqAllowMultiple,
        accept_terms: reqAcceptTerms,
      });
      if (res.error) {
        setFeedback({ type: "err", text: res.error });
      } else {
        if (!hasAcceptedCurrentTerms && reqAcceptTerms) {
          setAcceptedTermsVersion(CURRENT_TERMS_VERSION);
          setAcceptedTermsAt(new Date().toISOString());
          setVolAcceptTerms(true);
        }
        setFeedback({ type: "ok", text: "Richiesta pubblicata con successo." });
        setShowCreateForm(false);
        setReqTitle("");
        setReqDescription("");
        setReqArea("");
        setReqPrivateAddress("");
        setReqNotes("");
        setActiveTab("my_requests");
      }
    });
  }

  function handleSaveVolunteer(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await saveVolunteerProfile({
        is_active: volActive,
        is_paused: volPaused,
        categories: volCategories,
        exclusions: volExclusions,
        exclusion_notes: volExclusionNotes,
        preferred_city: volCity,
        preferred_country: volCountry,
        max_radius_km: volRadius,
        allow_intercity: volIntercity,
        allow_remote: volRemote,
        allow_international_remote: volInternational,
        preferred_days: volDays,
        preferred_time_slots: volSlots,
        availability_notes: volNotes,
        accept_terms: volAcceptTerms,
      });
      if (res.error) {
        setFeedback({ type: "err", text: res.error });
      } else {
        if (!hasAcceptedCurrentTerms && volAcceptTerms && volActive) {
          setAcceptedTermsVersion(CURRENT_TERMS_VERSION);
          setAcceptedTermsAt(new Date().toISOString());
          setReqAcceptTerms(true);
        }
        setFeedback({ type: "ok", text: "Preferenze di volontariato salvate." });
      }
    });
  }

  const activeConversation =
    conversations.find((c) => c.id === activeConvId) ?? conversations[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Emergency & Medical Boundary Banner */}
      <div
        role="region"
        aria-label="Avviso sulle emergenze"
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-warning-soft p-4 text-warning-strong"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p className="text-sm font-medium">
            <strong>Non è un servizio di emergenza né medico:</strong> i volontari offrono supporto pratico e compagnia. In caso di urgenza sanitaria o pericolo, chiama subito il{" "}
            <span className="underline">112</span> (o il numero di emergenza locale).
          </p>
        </div>
      </div>

      {/* Dual Role Entry Hero */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary-strong">
              <LifeBuoy className="h-4 w-4" />
              Ho bisogno di aiuto
            </span>
            <h2 className="text-xl font-bold text-foreground">Chiedi una mano alla comunità</h2>
            <p className="text-base text-muted-foreground">
              Spesa, commissioni, compagnia o accompagnamento pratico: pubblica una richiesta semplice e scegli tu chi accogliere.
            </p>
          </div>
          <div>
            <Button
              size="lg"
              onClick={() => {
                setShowCreateForm(true);
                setEditingReq(null);
              }}
            >
              <PlusCircle className="mr-2 h-5 w-5" />
              Crea richiesta di aiuto
            </Button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-soft px-3 py-1 text-sm font-medium text-secondary-strong">
              <HandHeart className="h-4 w-4" />
              Voglio aiutare qualcuno
            </span>
            <h2 className="text-xl font-bold text-foreground">
              {volunteerProfile?.is_active
                ? volunteerProfile.is_paused
                  ? "Volontariato in pausa"
                  : "Sei attivo come volontario"
                : "Diventa volontario"}
            </h2>
            <p className="text-base text-muted-foreground">
              Decidi tu come, quando e dove dare disponibilità. Puoi mettere in pausa o disattivare in qualsiasi momento.
            </p>
          </div>
          <div>
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setActiveTab("volunteer")}
            >
              <HeartHandshake className="mr-2 h-5 w-5" />
              {volunteerProfile?.is_active ? "Apri pannello volontario" : "Attiva volontariato"}
            </Button>
          </div>
        </div>
      </div>

      {/* Status Role Pill Summary & Terms Link */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-3">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-semibold text-foreground">Il tuo ruolo attuale:</span>
          <span className="rounded-full bg-primary-soft px-3 py-1 font-medium text-primary-strong">
            Richiedente ({myOwnRequests.filter((r) => !["completed", "cancelled", "expired"].includes(r.effective_status)).length} attive)
          </span>
          <span className="rounded-full bg-secondary-soft px-3 py-1 font-medium text-secondary-strong">
            {volunteerProfile?.is_active
              ? volunteerProfile.is_paused
                ? "Volontario (In pausa)"
                : "Volontario (Attivo)"
              : "Volontario (Disattivato)"}
          </span>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setTermsModalOpen(true)}
        >
          <FileText className="mr-1.5 h-4 w-4" />
          Termini e Condizioni
        </Button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`rounded-xl border p-4 text-base font-medium ${
            feedback.type === "err"
              ? "border-warning-strong bg-warning-soft text-warning-strong"
              : "border-secondary bg-primary-soft text-secondary-strong"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* In-app Notifications Strip */}
      {notifications.length > 0 && (
        <Card title={`Notifiche recenti (${notifications.length})`}>
          <div className="space-y-3">
            {notifications.slice(0, 5).map((n) => (
              <div
                key={n.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-3"
              >
                <div className="flex items-start gap-3">
                  <Bell className="mt-1 h-4 w-4 shrink-0 text-primary-strong" />
                  <div>
                    <p className="font-semibold text-foreground">{n.title}</p>
                    <p className="text-sm text-muted-foreground">{n.body}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => startTransition(() => void dismissNotification(n.id))}
                >
                  Chiudi
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Primary Section Navigation */}
      <nav aria-label="Viste Aiuto e Volontariato" className="flex flex-wrap gap-2">
        <Button
          variant={activeTab === "discover" ? "default" : "outline"}
          onClick={() => setActiveTab("discover")}
        >
          Esplora richieste ({discoverableList.length})
        </Button>
        <Button
          variant={activeTab === "my_requests" ? "default" : "outline"}
          onClick={() => setActiveTab("my_requests")}
        >
          Le mie richieste ({myOwnRequests.length})
        </Button>
        <Button
          variant={activeTab === "volunteer" ? "default" : "outline"}
          onClick={() => setActiveTab("volunteer")}
        >
          Pannello volontario
        </Button>
        <Button
          variant={activeTab === "messages" ? "default" : "outline"}
          onClick={() => setActiveTab("messages")}
        >
          <MessageSquare className="mr-2 h-4 w-4" />
          Messaggi {unreadMessagesCount > 0 ? `(${unreadMessagesCount})` : ""}
        </Button>
        <Button
          variant={activeTab === "safety" ? "default" : "outline"}
          onClick={() => setActiveTab("safety")}
        >
          <ShieldAlert className="mr-2 h-4 w-4" />
          Sicurezza{currentUser.is_moderator ? ` & Moderazione (${moderationReports.length})` : ""}
        </Button>
      </nav>

      {/* Create Request Form */}
      {showCreateForm && (
        <Card title="Nuova richiesta di aiuto">
          <form onSubmit={handleCreateSubmit} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="req-title">Titolo breve *</Label>
                <Input
                  id="req-title"
                  className="mt-2"
                  placeholder="Es. Spesa alimentare giovedì pomeriggio"
                  value={reqTitle}
                  onChange={(e) => setReqTitle(e.target.value)}
                  required
                />
              </div>

              <div>
                <Label htmlFor="req-category">Categoria di aiuto *</Label>
                <select
                  id="req-category"
                  value={reqCategory}
                  onChange={(e) => setReqCategory(e.target.value as AssistanceCategory)}
                  className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground"
                >
                  {Object.entries(CATEGORY_LABELS).map(([key, val]) => (
                    <option key={key} value={key}>
                      {val.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <Label htmlFor="req-desc">Descrizione della situazione *</Label>
              <textarea
                id="req-desc"
                rows={3}
                className="mt-2 w-full rounded-md border border-input bg-background p-3 text-base text-foreground"
                placeholder="Spiega con parole semplici di cosa hai bisogno..."
                value={reqDescription}
                onChange={(e) => setReqDescription(e.target.value)}
                required
              />
            </div>

            {/* Activity requirements so volunteer exclusions are respected */}
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-foreground">
                Caratteristiche dell&apos;attività (opzionale, aiuta a trovare il volontario giusto)
              </legend>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "no_driving", label: "Richiede trasporto in auto" },
                  { id: "no_heavy_lifting", label: "Richiede sollevamento pesi" },
                  { id: "no_medical_escort", label: "Accompagnamento a visita medica" },
                ].map((tag) => {
                  const active = reqTags.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() =>
                        setReqTags((prev) =>
                          active ? prev.filter((t) => t !== tag.id) : [...prev, tag.id]
                        )
                      }
                      className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium ${
                        active
                          ? "border-primary bg-primary-soft text-primary-strong"
                          : "border-border bg-background text-foreground"
                      }`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Immediate vs Scheduled */}
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <Label htmlFor="req-mode">Quando serve aiuto *</Label>
                <select
                  id="req-mode"
                  value={reqScheduleMode}
                  onChange={(e) => {
                    const mode = e.target.value as ScheduleMode;
                    setReqScheduleMode(mode);
                    if (mode === "immediate") setReqUrgency("immediate");
                  }}
                  className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground"
                >
                  <option value="immediate">Subito / Prima possibile</option>
                  <option value="scheduled">Data e ora programmate</option>
                </select>
              </div>

              {reqScheduleMode === "scheduled" && (
                <>
                  <div>
                    <Label htmlFor="req-date">Data e ora *</Label>
                    <Input
                      id="req-date"
                      type="datetime-local"
                      className="mt-2"
                      value={reqScheduledFor}
                      onChange={(e) => setReqScheduledFor(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="req-urgency">Urgenza *</Label>
                    <select
                      id="req-urgency"
                      value={reqUrgency}
                      onChange={(e) => setReqUrgency(e.target.value as RequestUrgency)}
                      className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground"
                    >
                      <option value="soon">A breve</option>
                      <option value="scheduled">Programmato</option>
                    </select>
                  </div>
                </>
              )}

              <div>
                <Label htmlFor="req-expires">Scadenza richiesta (ore) *</Label>
                <Input
                  id="req-expires"
                  type="number"
                  min={1}
                  max={720}
                  className="mt-2"
                  value={reqExpiresHours}
                  onChange={(e) => setReqExpiresHours(Number(e.target.value))}
                />
              </div>
            </div>

            {/* Visibility & Location Privacy */}
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="req-scope">Visibilità geografica *</Label>
                <select
                  id="req-scope"
                  value={reqScope}
                  onChange={(e) => setReqScope(e.target.value as VisibilityScope)}
                  className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground"
                >
                  {Object.entries(SCOPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="req-city">Città *</Label>
                <Input
                  id="req-city"
                  className="mt-2"
                  value={reqCity}
                  onChange={(e) => setReqCity(e.target.value)}
                  required
                />
              </div>

              <div>
                <Label htmlFor="req-area">Zona o quartiere (visibile pubblicamente) *</Label>
                <Input
                  id="req-area"
                  className="mt-2"
                  placeholder="Es. Quartiere Prati / Zona Stazione"
                  value={reqArea}
                  onChange={(e) => setReqArea(e.target.value)}
                  required
                />
              </div>

              <div>
                <Label htmlFor="req-private-addr">
                  Indirizzo preciso (privato: mostrato solo dopo tua accettazione)
                </Label>
                <Input
                  id="req-private-addr"
                  className="mt-2"
                  placeholder="Via e numero civico (opzionale)"
                  value={reqPrivateAddress}
                  onChange={(e) => setReqPrivateAddress(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="req-country">Paese (codice ISO, es. IT, CH, FR)</Label>
                <Input
                  id="req-country"
                  maxLength={2}
                  className="mt-2 uppercase"
                  value={reqCountry}
                  onChange={(e) => setReqCountry(e.target.value.toUpperCase())}
                />
              </div>
              <div>
                <Label htmlFor="req-notes">Note aggiuntive (opzionale)</Label>
                <Input
                  id="req-notes"
                  className="mt-2"
                  placeholder="Es. Citofono Rossi, preferisco chiamata prima"
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Switch
                id="req-multi"
                checked={reqAllowMultiple}
                onChange={(e) => setReqAllowMultiple(e.target.checked)}
              />
              <Label htmlFor="req-multi">Consenti più volontari per questa richiesta</Label>
            </div>

            {!hasAcceptedCurrentTerms && (
              <div className="flex items-start gap-3 rounded-lg border border-border bg-background p-3.5">
                <Switch
                  id="req-accept-terms"
                  checked={reqAcceptTerms}
                  onChange={(e) => setReqAcceptTerms(e.target.checked)}
                />
                <Label htmlFor="req-accept-terms" className="text-sm leading-snug">
                  Ho letto e accetto i{" "}
                  <button
                    type="button"
                    onClick={() => setTermsModalOpen(true)}
                    className="font-semibold text-primary underline"
                  >
                    Termini e Condizioni del servizio
                  </button>{" "}
                  e confermo che la richiesta non riguarda un&apos;emergenza sanitaria. *
                </Label>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Button type="submit" size="lg" disabled={isPending}>
                Pubblica richiesta
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setShowCreateForm(false)}
              >
                Annulla
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* VIEW 1: DISCOVER REQUESTS */}
      {activeTab === "discover" && (
        <div className="space-y-6">
          <Card title="Filtra per zona, distanza e tipo di aiuto">
            <div className="grid gap-4 md:grid-cols-4">
              <div>
                <Label htmlFor="filter-city">Città di riferimento</Label>
                <div className="mt-2 flex gap-2">
                  <Input
                    id="filter-city"
                    value={customCity}
                    onChange={(e) => {
                      setCustomCity(e.target.value);
                      setGeoCoords(null);
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleRequestGeolocation}
                    title="Usa posizione approssimativa del browser"
                  >
                    <MapPin className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div>
                <Label htmlFor="filter-radius">Raggio di ricerca (km)</Label>
                <select
                  id="filter-radius"
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground"
                >
                  {[5, 10, 20, 50, 100, 250].map((km) => (
                    <option key={km} value={km}>
                      Entro {km} km
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="filter-cat">Categoria</Label>
                <select
                  id="filter-cat"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as any)}
                  className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground"
                >
                  <option value="all">Tutte le categorie</option>
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="filter-scope">Ambito</Label>
                <select
                  id="filter-scope"
                  value={scopeFilter}
                  onChange={(e) => setScopeFilter(e.target.value as any)}
                  className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground"
                >
                  <option value="all">Tutti gli ambiti</option>
                  {Object.entries(SCOPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={urgencyFilter === "all" ? "secondary" : "outline"}
                  onClick={() => setUrgencyFilter("all")}
                >
                  Tutte le urgenze
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={urgencyFilter === "immediate" ? "secondary" : "outline"}
                  onClick={() => setUrgencyFilter("immediate")}
                >
                  Solo urgenti
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={urgencyFilter === "scheduled" ? "secondary" : "outline"}
                  onClick={() => setUrgencyFilter("scheduled")}
                >
                  Programmate
                </Button>
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "list" ? "default" : "outline"}
                  onClick={() => setViewMode("list")}
                >
                  <List className="mr-1.5 h-4 w-4" />
                  Elenco
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "map" ? "default" : "outline"}
                  onClick={() => setViewMode("map")}
                >
                  <MapIcon className="mr-1.5 h-4 w-4" />
                  Mappa
                </Button>
              </div>
            </div>
          </Card>

          {viewMode === "map" ? (
            <RequestMapView
              requests={discoverableList}
              centerLabel={customCity}
              radiusKm={radiusKm}
              onSelectRequest={(req) => setSelectedRequest(req)}
            />
          ) : discoverableList.length === 0 ? (
            <EmptyState
              icon={HandHeart}
              title="Nessuna richiesta trovata in quest'area"
              description={
                widerRadiusKm
                  ? "Prova a cercare più lontano o a includere richieste a distanza."
                  : "Prova a cambiare categoria o ambito, oppure torna più tardi."
              }
              action={
                widerRadiusKm ? (
                  <Button onClick={() => setRadiusKm(widerRadiusKm)}>Cerca entro {widerRadiusKm} km</Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {discoverableList.map((req) => {
                const isExpired = req.effective_status === "expired";
                const badge =
                  VERIFICATION_BADGES[req.requester_verification_level] ??
                  VERIFICATION_BADGES.none;
                return (
                  <Card key={req.id} title={req.title}>
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2 text-sm">
                        <span className="rounded-full bg-primary-soft px-3 py-0.5 font-medium text-primary-strong">
                          {CATEGORY_LABELS[req.category].label}
                        </span>
                        <span className="rounded-full bg-secondary-soft px-3 py-0.5 font-medium text-secondary-strong">
                          {URGENCY_LABELS[req.urgency]}
                        </span>
                        <span className="rounded-full border border-border px-3 py-0.5 text-muted-foreground">
                          {STATUS_LABELS[req.effective_status]}
                        </span>
                      </div>

                      <p className="text-base text-foreground">{req.description}</p>

                      <div className="space-y-1 text-sm text-muted-foreground">
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-4 w-4 shrink-0" />
                          {req.city} ({req.country_code}) · Zona: {req.approximate_area}
                          {typeof req.distance_km === "number" ? ` · ~${req.distance_km} km` : ""}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-4 w-4 shrink-0" />
                          Quando:{" "}
                          {new Date(req.scheduled_for).toLocaleString("it-IT", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Globe className="h-4 w-4 shrink-0" />
                          {SCOPE_LABELS[req.visibility_scope]}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <ShieldCheck className="h-4 w-4 shrink-0 text-secondary" />
                          {req.requester_name || "Membro comunità"} · {badge.label}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-2">
                        <Button
                          onClick={() => setSelectedRequest(req)}
                          disabled={isExpired}
                        >
                          {isExpired ? "Richiesta scaduta" : "Vedi dettagli e offriti"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setReportTarget({
                              type: "request",
                              requestId: req.id,
                              userId: req.requester_id,
                              label: req.title,
                            })
                          }
                        >
                          Segnala
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Selected Request Detail & Offer Submission Modal */}
          {selectedRequest && (
            <Card title={`Dettagli richiesta: ${selectedRequest.title}`}>
              <div className="space-y-4">
                <p className="text-base text-foreground">{selectedRequest.description}</p>
                {selectedRequest.additional_notes && (
                  <p className="rounded-lg bg-background p-3 text-sm text-muted-foreground">
                    <strong>Note aggiuntive:</strong> {selectedRequest.additional_notes}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  <strong>Nota sulla verifica:</strong>{" "}
                  {VERIFICATION_BADGES[selectedRequest.requester_verification_level].detail}
                </p>

                {!volunteerProfile?.is_active ? (
                  <div className="rounded-lg bg-warning-soft p-4 text-warning-strong">
                    <p className="font-medium">
                      Per proporti come volontario devi prima attivare il tuo profilo volontario.
                    </p>
                    <Button
                      className="mt-3"
                      variant="secondary"
                      onClick={() => {
                        setSelectedRequest(null);
                        setActiveTab("volunteer");
                      }}
                    >
                      Attiva profilo volontario
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Label htmlFor="offer-msg">
                      Presentati e spiega come puoi aiutare *
                    </Label>
                    <textarea
                      id="offer-msg"
                      rows={3}
                      className="w-full rounded-md border border-input bg-background p-3 text-base text-foreground"
                      placeholder="Ciao! Abito in zona e posso aiutarti volentieri..."
                      value={offerMessage}
                      onChange={(e) => setOfferMessage(e.target.value)}
                    />
                    <div className="flex flex-wrap gap-3">
                      <Button
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            const res = await submitVolunteerOffer(
                              selectedRequest.id,
                              offerMessage
                            );
                            if (res.error) setFeedback({ type: "err", text: res.error });
                            else {
                              setFeedback({
                                type: "ok",
                                text: "Offerta inviata! Puoi ora scrivere nella sezione Messaggi.",
                              });
                              setOfferMessage("");
                              setSelectedRequest(null);
                            }
                          })
                        }
                      >
                        Invia disponibilità
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setSelectedRequest(null)}
                      >
                        Chiudi
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* VIEW 2: MY REQUESTS */}
      {activeTab === "my_requests" && (
        <div className="space-y-4">
          {myOwnRequests.length === 0 ? (
            <EmptyState
              icon={LifeBuoy}
              title="Non hai ancora pubblicato richieste"
              description="Quando avrai bisogno di una mano per la spesa, compagnia o una visita, potrai creare qui una richiesta."
              action={
                <Button onClick={() => setShowCreateForm(true)}>
                  Crea la tua prima richiesta
                </Button>
              }
            />
          ) : (
            myOwnRequests.map((req) => {
              const offersForReq = incomingOffers.filter((o) => o.request_id === req.id);
              const isEditable = ["open", "offer_received"].includes(req.effective_status);

              return (
                <Card key={req.id} title={req.title}>
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="rounded-full bg-primary-soft px-3 py-0.5 font-medium text-primary-strong">
                        {STATUS_LABELS[req.effective_status]}
                      </span>
                      <span className="rounded-full bg-secondary-soft px-3 py-0.5 font-medium text-secondary-strong">
                        {CATEGORY_LABELS[req.category].label}
                      </span>
                      <span className="text-muted-foreground">
                        Scade il{" "}
                        {new Date(req.expires_at).toLocaleString("it-IT", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>

                    {editingReq?.id === req.id ? (
                      <div className="space-y-3 rounded-lg border border-border bg-background p-4">
                        <Label htmlFor={`edit-title-${req.id}`}>Titolo</Label>
                        <Input
                          id={`edit-title-${req.id}`}
                          value={editingReq.title}
                          onChange={(e) =>
                            setEditingReq({ ...editingReq, title: e.target.value })
                          }
                        />
                        <Label htmlFor={`edit-desc-${req.id}`}>Descrizione</Label>
                        <textarea
                          id={`edit-desc-${req.id}`}
                          rows={2}
                          className="w-full rounded-md border border-input bg-background p-3 text-base"
                          value={editingReq.description}
                          onChange={(e) =>
                            setEditingReq({ ...editingReq, description: e.target.value })
                          }
                        />
                        <div className="flex gap-2">
                          <Button
                            onClick={() =>
                              startTransition(async () => {
                                const res = await updateOpenRequest({
                                  request_id: editingReq.id,
                                  title: editingReq.title,
                                  description: editingReq.description,
                                  approximate_area: editingReq.approximate_area,
                                  additional_notes: editingReq.additional_notes ?? "",
                                });
                                if (res.error) setFeedback({ type: "err", text: res.error });
                                else {
                                  setEditingReq(null);
                                  setFeedback({ type: "ok", text: "Richiesta aggiornata." });
                                }
                              })
                            }
                          >
                            Salva modifiche
                          </Button>
                          <Button variant="outline" onClick={() => setEditingReq(null)}>
                            Annulla
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-base text-foreground">{req.description}</p>
                    )}

                    {/* Lifecycle Actions */}
                    <div className="flex flex-wrap gap-2">
                      {isEditable && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingReq(req)}
                        >
                          Modifica
                        </Button>
                      )}
                      {req.effective_status === "accepted" && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            startTransition(() =>
                              void transitionRequestStatus(req.id, "in_progress")
                            )
                          }
                        >
                          Segna in corso
                        </Button>
                      )}
                      {["accepted", "in_progress"].includes(req.effective_status) && (
                        <Button
                          size="sm"
                          onClick={() =>
                            startTransition(() =>
                              void transitionRequestStatus(req.id, "completed")
                            )
                          }
                        >
                          <CheckCircle2 className="mr-1.5 h-4 w-4" />
                          Segna completata
                        </Button>
                      )}
                      {["open", "offer_received", "accepted"].includes(req.effective_status) && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            startTransition(() =>
                              void transitionRequestStatus(req.id, "cancelled")
                            )
                          }
                        >
                          Annulla richiesta
                        </Button>
                      )}
                    </div>

                    {/* Offers received on this request */}
                    <div className="space-y-3 border-t border-border pt-4">
                      <p className="font-semibold text-foreground">
                        Offerte ricevute ({offersForReq.length})
                      </p>
                      {offersForReq.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          Nessuna offerta ancora. I volontari compatibili possono vedere la richiesta.
                        </p>
                      ) : (
                        offersForReq.map((offer) => (
                          <div
                            key={offer.id}
                            className="space-y-2 rounded-lg border border-border bg-background p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="font-semibold text-foreground">
                                {offer.volunteer?.full_name || "Volontario"} ·{" "}
                                <span className="text-sm font-normal text-muted-foreground">
                                  Stato: {offer.status}
                                </span>
                              </p>
                              <span className="text-xs text-muted-foreground">
                                {
                                  VERIFICATION_BADGES[
                                    (offer.volunteer?.verification_level as VerificationLevel) ||
                                      "none"
                                  ].label
                                }
                              </span>
                            </div>
                            <p className="text-sm text-foreground">{offer.message}</p>
                            <div className="flex flex-wrap gap-2 pt-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setActiveTab("messages")}
                              >
                                Apri conversazione
                              </Button>
                              {offer.status === "pending" && (
                                <>
                                  <Button
                                    size="sm"
                                    onClick={() =>
                                      startTransition(() =>
                                        void respondToOffer(offer.id, "accepted")
                                      )
                                    }
                                  >
                                    Accetta volontario
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      startTransition(() =>
                                        void respondToOffer(offer.id, "declined")
                                      )
                                    }
                                  >
                                    Rifiuta
                                  </Button>
                                </>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  startTransition(() =>
                                    void blockCommunityUser(offer.volunteer_id)
                                  )
                                }
                              >
                                Blocca utente
                              </Button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* VIEW 3: VOLUNTEER DASHBOARD & CONFIGURATION */}
      {activeTab === "volunteer" && (
        <div className="space-y-6">
          <Card title="Stato e preferenze del volontario">
            <form onSubmit={handleSaveVolunteer} className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-background p-4">
                <div className="flex items-center gap-3">
                  <Switch
                    id="vol-active"
                    checked={volActive}
                    onChange={(e) => setVolActive(e.target.checked)}
                  />
                  <Label htmlFor="vol-active">
                    Attiva disponibilità come volontario
                  </Label>
                </div>

                {volActive && (
                  <div className="flex items-center gap-3">
                    <Switch
                      id="vol-paused"
                      checked={volPaused}
                      onChange={(e) => setVolPaused(e.target.checked)}
                    />
                    <Label htmlFor="vol-paused">Metti temporaneamente in pausa</Label>
                  </div>
                )}
              </div>

              {/* A. Assistance capabilities */}
              <fieldset className="space-y-3">
                <legend className="text-base font-semibold text-foreground">
                  Che tipo di aiuto ti senti di offrire? *
                </legend>
                <div className="grid gap-3 md:grid-cols-3">
                  {(Object.keys(CATEGORY_LABELS) as AssistanceCategory[]).map((cat) => {
                    const checked = volCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setVolCategories((prev) =>
                            checked ? prev.filter((c) => c !== cat) : [...prev, cat]
                          )
                        }
                        className={`flex flex-col items-start gap-1 rounded-xl border p-4 text-left transition ${
                          checked
                            ? "border-primary-strong bg-secondary-soft text-secondary-strong"
                            : "border-input bg-background text-foreground"
                        }`}
                      >
                        <span className="font-semibold">{CATEGORY_LABELS[cat].label}</span>
                        <span className="text-sm">
                          {CATEGORY_LABELS[cat].description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Exclusions */}
              <fieldset className="space-y-3">
                <legend className="text-base font-semibold text-foreground">
                  C&apos;è qualcosa che NON ti senti di fare?
                </legend>
                <div className="flex flex-wrap gap-2">
                  {EXCLUSION_OPTIONS.map((ex) => {
                    const selected = volExclusions.includes(ex.id);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() =>
                          setVolExclusions((prev) =>
                            selected ? prev.filter((i) => i !== ex.id) : [...prev, ex.id]
                          )
                        }
                        className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium ${
                          selected
                            ? "border-warning-strong bg-warning-soft text-warning-strong"
                            : "border-border bg-background text-foreground"
                        }`}
                      >
                        {ex.label}
                      </button>
                    );
                  })}
                </div>
                <div>
                  <Label htmlFor="vol-ex-notes">Altre precisazioni sui tuoi limiti (opzionale)</Label>
                  <Input
                    id="vol-ex-notes"
                    className="mt-2"
                    placeholder="Es. Posso fare la spesa ma non guidare"
                    value={volExclusionNotes}
                    onChange={(e) => setVolExclusionNotes(e.target.value)}
                  />
                </div>
              </fieldset>

              {/* B. Geographical preferences */}
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label htmlFor="vol-city">Città o area preferita</Label>
                  <Input
                    id="vol-city"
                    className="mt-2"
                    value={volCity}
                    onChange={(e) => setVolCity(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="vol-country">Paese (ISO)</Label>
                  <Input
                    id="vol-country"
                    maxLength={2}
                    className="mt-2 uppercase"
                    value={volCountry}
                    onChange={(e) => setVolCountry(e.target.value.toUpperCase())}
                  />
                </div>
                <div>
                  <Label htmlFor="vol-radius">Distanza massima (km)</Label>
                  <Input
                    id="vol-radius"
                    type="number"
                    min={1}
                    max={500}
                    className="mt-2"
                    value={volRadius}
                    onChange={(e) => setVolRadius(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6">
                <div className="flex items-center gap-3">
                  <Switch
                    id="vol-intercity"
                    checked={volIntercity}
                    onChange={(e) => setVolIntercity(e.target.checked)}
                  />
                  <Label htmlFor="vol-intercity">Disponibile per aiuto in altre città</Label>
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    id="vol-remote"
                    checked={volRemote}
                    onChange={(e) => setVolRemote(e.target.checked)}
                  />
                  <Label htmlFor="vol-remote">Supporto a distanza (telefono/messaggi)</Label>
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    id="vol-intl"
                    checked={volInternational}
                    onChange={(e) => setVolInternational(e.target.checked)}
                  />
                  <Label htmlFor="vol-intl">Supporto internazionale a distanza</Label>
                </div>
              </div>

              {/* C. Availability */}
              <div className="space-y-3">
                <p className="text-base font-semibold text-foreground">Giorni e fasce orarie preferite</p>
                <div className="flex flex-wrap gap-2">
                  {DAY_OPTIONS.map((d) => {
                    const active = volDays.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          setVolDays((prev) =>
                            active ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                          )
                        }
                        className={`min-h-11 min-w-14 rounded-lg border px-3 py-2 text-sm font-medium ${
                          active
                            ? "border-primary bg-primary-soft text-primary-strong"
                            : "border-border bg-background text-foreground"
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-2">
                  {TIME_SLOT_OPTIONS.map((s) => {
                    const active = volSlots.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          setVolSlots((prev) =>
                            active ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                          )
                        }
                        className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium ${
                          active
                            ? "border-primary bg-primary-soft text-primary-strong"
                            : "border-border bg-background text-foreground"
                        }`}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!hasAcceptedCurrentTerms && (
                <div className="flex items-start gap-3 rounded-lg border border-border bg-background p-3.5">
                  <Switch
                    id="vol-accept-terms"
                    checked={volAcceptTerms}
                    onChange={(e) => setVolAcceptTerms(e.target.checked)}
                  />
                  <Label htmlFor="vol-accept-terms" className="text-sm leading-snug">
                    Ho letto e accetto i{" "}
                    <button
                      type="button"
                      onClick={() => setTermsModalOpen(true)}
                      className="font-semibold text-primary underline"
                    >
                      Termini e Condizioni del servizio
                    </button>{" "}
                    e dichiaro di agire come volontario non sanitario sotto la mia responsabilità. *
                  </Label>
                </div>
              )}

              <Button type="submit" size="lg" disabled={isPending}>
                Salva impostazioni volontario
              </Button>
            </form>
          </Card>

          {/* Volunteer Offers & Commitments History */}
          <Card title={`I tuoi impegni e offerte (${myOffers.length})`}>
            {myOffers.length === 0 ? (
              <div>
                <p className="text-base text-muted-foreground">Non hai ancora inviato offerte di aiuto.</p>
                <Button className="mt-4" onClick={() => setActiveTab("discover")}>
                  Esplora le richieste
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {myOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-background p-4"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-foreground">
                        {offer.request?.title || "Richiesta"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Stato offerta: <strong>{offer.status}</strong> · Città:{" "}
                        {offer.request?.city}
                      </p>
                      {offer.status === "accepted" && offer.request?.private_address && (
                        <p className="rounded bg-secondary-soft px-2.5 py-1 text-sm text-secondary-strong">
                          Indirizzo condiviso dopo accettazione: {offer.request.private_address}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setActiveTab("messages")}
                      >
                        Messaggi
                      </Button>
                      {offer.status === "pending" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            startTransition(() => void respondToOffer(offer.id, "withdrawn"))
                          }
                        >
                          Ritira offerta
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* VIEW 4: INTERNAL MESSAGING */}
      {activeTab === "messages" && (
        <div className="grid gap-6 md:grid-cols-3">
          <Card title="Conversazioni">
            {conversations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nessuna conversazione attiva. Le chat si aprono quando un volontario invia un&apos;offerta.
              </p>
            ) : (
              <div className="space-y-2">
                {conversations.map((c) => {
                  const otherName =
                    c.requester_id === currentUser.id
                      ? c.volunteer?.full_name
                      : c.requester?.full_name;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActiveConvId(c.id)}
                      className={`w-full rounded-lg border p-3 text-left transition ${
                        activeConversation?.id === c.id
                          ? "border-primary bg-primary-soft text-primary-strong"
                          : "border-border bg-background text-foreground"
                      }`}
                    >
                      <p className="font-semibold">{otherName || "Membro comunità"}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {c.request?.title || "Richiesta"}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <div className="md:col-span-2">
            <Card
              title={
                activeConversation
                  ? `Chat per: ${activeConversation.request?.title ?? "Richiesta"}`
                  : "Messaggi"
              }
            >
              {!activeConversation ? (
                <p className="text-base text-muted-foreground">
                  Seleziona una conversazione per leggere e inviare messaggi.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background p-3 text-sm text-muted-foreground">
                    <span>
                      Non condividere dati bancari o password. Concorda qui orari e dettagli pratici.
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setReportTarget({
                          type: "conversation",
                          conversationId: activeConversation.id,
                          userId:
                            activeConversation.requester_id === currentUser.id
                              ? activeConversation.volunteer_id
                              : activeConversation.requester_id,
                          label: activeConversation.request?.title ?? "Conversazione",
                        })
                      }
                    >
                      Segnala chat
                    </Button>
                  </div>

                  <div className="max-h-80 space-y-3 overflow-y-auto rounded-lg border border-border bg-background p-4">
                    {(activeConversation.messages ?? []).map((m: any) => {
                      const mine = m.sender_id === currentUser.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                        >
                          <div
                            className={`max-w-md rounded-xl px-4 py-2.5 text-base ${
                              mine
                                ? "bg-secondary-soft text-secondary-strong"
                                : "border border-border bg-card text-foreground"
                            }`}
                          >
                            <p>{m.body}</p>
                          </div>
                          <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {new Date(m.created_at).toLocaleTimeString("it-IT", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!chatText.trim()) return;
                      startTransition(async () => {
                        const res = await sendChatMessage(activeConversation.id, chatText);
                        if (res.error) setFeedback({ type: "err", text: res.error });
                        else setChatText("");
                      });
                    }}
                    className="flex gap-2"
                  >
                    <Label htmlFor="chat-input" className="sr-only">
                      Scrivi un messaggio
                    </Label>
                    <Input
                      id="chat-input"
                      placeholder="Scrivi un messaggio..."
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                    />
                    <Button type="submit" disabled={isPending}>
                      Invia
                    </Button>
                  </form>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* VIEW 5: SAFETY, BLOCKING & MODERATION */}
      {activeTab === "safety" && (
        <div className="space-y-6">
          <Card title="Utenti bloccati">
            {blockedUsers.length === 0 ? (
              <p className="text-base text-muted-foreground">
                Non hai bloccato nessun utente. Gli utenti bloccati non possono contattarti né interagire con le tue richieste.
              </p>
            ) : (
              <div className="space-y-3">
                {blockedUsers.map((b) => (
                  <div
                    key={b.blocked_id}
                    className="flex items-center justify-between rounded-lg border border-border bg-background p-3"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <UserX className="h-4 w-4 text-warning-strong" />
                      {b.blocked?.full_name || b.blocked_id}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        startTransition(() => void unblockCommunityUser(b.blocked_id))
                      }
                    >
                      Sblocca
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {currentUser.is_moderator && (
            <Card title={`Coda moderazione (${moderationReports.length})`}>
              {moderationReports.length === 0 ? (
                <p className="text-base text-muted-foreground">
                  Nessuna segnalazione aperta al momento.
                </p>
              ) : (
                <div className="space-y-4">
                  {moderationReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="space-y-2 rounded-lg border border-border bg-background p-4"
                    >
                      <p className="font-semibold text-foreground">
                        Tipo: {rep.target_type} · Motivo: {rep.reason} · Stato: {rep.status}
                      </p>
                      <p className="text-sm text-foreground">{rep.details}</p>
                      {rep.status === "open" && (
                        <div className="flex flex-wrap gap-2 pt-2">
                          {rep.target_request_id && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                startTransition(() =>
                                  void resolveModerationReport(
                                    rep.id,
                                    "resolve_hide_request",
                                    "Richiesta rimossa dal moderatore"
                                  )
                                )
                              }
                            >
                              Nascondi richiesta
                            </Button>
                          )}
                          {rep.target_user_id && (
                            <Button
                              size="sm"
                              onClick={() =>
                                startTransition(() =>
                                  void resolveModerationReport(
                                    rep.id,
                                    "resolve_suspend_user",
                                    "Account sospeso dal moderatore"
                                  )
                                )
                              }
                            >
                              Sospendi account
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              startTransition(() =>
                                void resolveModerationReport(
                                  rep.id,
                                  "dismiss",
                                  "Segnalazione archiviata"
                                )
                              )
                            }
                          >
                            Archivia
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* Report Modal / Drawer */}
      {reportTarget && (
        <Card title={`Segnala: ${reportTarget.label}`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startTransition(async () => {
                const res = await submitModerationReport({
                  target_type: reportTarget.type,
                  target_user_id: reportTarget.userId,
                  target_request_id: reportTarget.requestId,
                  target_conversation_id: reportTarget.conversationId,
                  reason: reportReason,
                  details: reportDetails,
                });
                if (res.error) setFeedback({ type: "err", text: res.error });
                else {
                  setFeedback({
                    type: "ok",
                    text: "Segnalazione inviata al team di moderazione.",
                  });
                  setReportTarget(null);
                  setReportDetails("");
                }
              });
            }}
            className="space-y-4"
          >
            <div>
              <Label htmlFor="rep-reason">Motivo della segnalazione</Label>
              <select
                id="rep-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as any)}
                className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-base"
              >
                <option value="unsafe_conduct">Comportamento non sicuro</option>
                <option value="inappropriate_behavior">Comportamento inappropriato</option>
                <option value="harassment">Molestie</option>
                <option value="fraudulent_activity">Attività sospetta o fraudolenta</option>
                <option value="misleading_request">Richiesta fuorviante</option>
                <option value="medical_boundary_violation">
                  Richiesta/offerta di prestazioni mediche non consentite
                </option>
                <option value="other">Altro</option>
              </select>
            </div>
            <div>
              <Label htmlFor="rep-details">Dettagli *</Label>
              <textarea
                id="rep-details"
                rows={3}
                className="mt-2 w-full rounded-md border border-input bg-background p-3 text-base"
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                required
              />
            </div>
            <div className="flex gap-3">
              <Button type="submit" disabled={isPending}>
                Invia segnalazione
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReportTarget(null)}
              >
                Annulla
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Terms & Conditions Modal */}
      <TermsModal
        open={termsModalOpen}
        onClose={() => setTermsModalOpen(false)}
        acceptedVersion={acceptedTermsVersion}
        acceptedAt={acceptedTermsAt}
        isPending={isPending}
        onAccept={() =>
          startTransition(async () => {
            const res = await acceptTermsAndConditions(CURRENT_TERMS_VERSION);
            if (res.error) {
              setFeedback({ type: "err", text: res.error });
            } else {
              const nowIso = new Date().toISOString();
              setAcceptedTermsVersion(CURRENT_TERMS_VERSION);
              setAcceptedTermsAt(nowIso);
              setReqAcceptTerms(true);
              setVolAcceptTerms(true);
              setTermsModalOpen(false);
              setFeedback({ type: "ok", text: "Termini e Condizioni accettati." });
            }
          })
        }
      />
    </div>
  );
}
