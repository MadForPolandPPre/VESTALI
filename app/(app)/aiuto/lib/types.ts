export type AssistanceCategory = "everyday" | "companionship" | "health_support";
export type RequestUrgency = "immediate" | "soon" | "scheduled";
export type ScheduleMode = "immediate" | "scheduled";
export type VisibilityScope = "local" | "intercity" | "remote" | "international";
export type RequestStatus =
  | "open"
  | "offer_received"
  | "accepted"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "expired";

export type VerificationLevel =
  | "none"
  | "email_synthetic"
  | "community_vouched"
  | "document_checked";

export type OfferStatus = "pending" | "accepted" | "declined" | "withdrawn" | "completed";

export const CATEGORY_LABELS: Record<AssistanceCategory, { label: string; description: string }> = {
  everyday: {
    label: "Aiuto quotidiano",
    description: "Spesa, commissioni, ritiro farmaci consentiti, piccoli spostamenti o faccende pratiche.",
  },
  companionship: {
    label: "Compagnia e ascolto",
    description: "Visite a casa, chiacchiere, telefonate di compagnia o supporto durante la convalescenza.",
  },
  health_support: {
    label: "Supporto pratico alla salute",
    description: "Accompagnamento a visite mediche, organizzazione pratica o orientamento ai servizi (non medico).",
  },
};

export const URGENCY_LABELS: Record<RequestUrgency, string> = {
  immediate: "Urgente (prima possibile)",
  soon: "A breve (entro 24-48 ore)",
  scheduled: "Programmato",
};

export const SCOPE_LABELS: Record<VisibilityScope, string> = {
  local: "Locale (nella tua zona)",
  intercity: "Altra città (disponibilità a spostarsi)",
  remote: "A distanza (telefono / messaggi)",
  international: "Internazionale (a distanza)",
};

export const STATUS_LABELS: Record<RequestStatus, string> = {
  open: "Aperta",
  offer_received: "Offerta ricevuta",
  accepted: "Accettata",
  in_progress: "In corso",
  completed: "Completata",
  cancelled: "Annullata",
  expired: "Scaduta",
};

export const EXCLUSION_OPTIONS = [
  { id: "no_driving", label: "Non posso offrire trasporto in auto" },
  { id: "no_heavy_lifting", label: "Non posso sollevare pesi o fare sforzi fisici" },
  { id: "remote_only", label: "Solo supporto a distanza (no visite di persona)" },
  { id: "no_night", label: "Non disponibile in orario serale o notturno" },
  { id: "no_medical_escort", label: "Non posso accompagnare a visite ospedaliere" },
] as const;

export const DAY_OPTIONS = [
  { id: "mon", label: "Lun" },
  { id: "tue", label: "Mar" },
  { id: "wed", label: "Mer" },
  { id: "thu", label: "Gio" },
  { id: "fri", label: "Ven" },
  { id: "sat", label: "Sab" },
  { id: "sun", label: "Dom" },
] as const;

export const TIME_SLOT_OPTIONS = [
  { id: "morning", label: "Mattina (08:00 - 13:00)" },
  { id: "afternoon", label: "Pomeriggio (13:00 - 18:00)" },
  { id: "evening", label: "Sera (18:00 - 21:00)" },
] as const;

export const VERIFICATION_BADGES: Record<VerificationLevel, { label: string; detail: string }> = {
  none: {
    label: "Account base",
    detail: "Membro registrato nella comunità. Nessuna verifica aggiuntiva dichiarata.",
  },
  email_synthetic: {
    label: "Profilo attivo",
    detail: "Account comunitario attivo. Non garantisce competenze mediche.",
  },
  community_vouched: {
    label: "Conosciuto dalla comunità",
    detail: "Referenziato da altri membri locali. Non sostituisce professionisti sanitari.",
  },
  document_checked: {
    label: "Identità verificata",
    detail: "Documento d'identità controllato. Non attesta qualifiche mediche o sanitarie.",
  },
};

export interface VolunteerProfile {
  user_id: string;
  is_active: boolean;
  is_paused: boolean;
  categories: AssistanceCategory[];
  exclusions: string[];
  exclusion_notes: string | null;
  preferred_city: string | null;
  preferred_country: string | null;
  preferred_lat: number | null;
  preferred_lng: number | null;
  max_radius_km: number;
  allow_intercity: boolean;
  allow_remote: boolean;
  allow_international_remote: boolean;
  preferred_days: string[];
  preferred_time_slots: string[];
  availability_notes: string | null;
}

export interface DiscoverableRequest {
  id: string;
  requester_id: string;
  title: string;
  description: string;
  category: AssistanceCategory;
  required_tags: string[];
  urgency: RequestUrgency;
  schedule_mode: ScheduleMode;
  scheduled_for: string;
  expires_at: string;
  visibility_scope: VisibilityScope;
  city: string;
  country_code: string;
  timezone: string;
  approximate_area: string;
  private_address: string | null;
  approx_lat: number | null;
  approx_lng: number | null;
  additional_notes: string | null;
  allow_multiple_volunteers: boolean;
  effective_status: RequestStatus;
  created_at: string;
  requester_name: string | null;
  requester_city: string | null;
  requester_verification_level: VerificationLevel;
  requester_verification_note: string | null;
  distance_km?: number | null;
  match_score?: number;
  match_reasons?: string[];
}
