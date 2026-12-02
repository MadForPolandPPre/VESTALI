 "use client";

import { useState } from "react";
import { MapPin, Plus, Minus, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABELS, type DiscoverableRequest } from "../lib/types";

interface RequestMapViewProps {
  requests: DiscoverableRequest[];
  centerLabel: string;
  radiusKm: number;
  onSelectRequest: (req: DiscoverableRequest) => void;
}

/**
 * Privacy-preserving interactive geographical discovery view.
 * Renders approximate areas only (never exact residential coordinates) and provides a
 * clean integration boundary if an external tile provider (e.g. MapLibre/Leaflet) is configured.
 */
export function RequestMapView({
  requests,
  centerLabel,
  radiusKm,
  onSelectRequest,
}: RequestMapViewProps) {
  const [zoom, setZoom] = useState<number>(1);
  const [selectedId, setSelectedId] = useState<string | null>(requests[0]?.id ?? null);

  const selectedRequest = requests.find((r) => r.id === selectedId) ?? requests[0] ?? null;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-semibold text-foreground">
            Mappa delle zone di aiuto intorno a {centerLabel}
          </p>
          <p className="text-sm text-muted-foreground">
            Raggio selezionato: {radiusKm} km. Per la privacy, vengono mostrate solo le zone approssimative.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
            aria-label="Riduci ingrandimento mappa"
          >
            <Minus className="h-4 w-4" />
          </Button>
          <span className="min-w-14 text-center text-sm text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
            aria-label="Aumenta ingrandimento mappa"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Interactive Radar / Grid Canvas */}
      <div
        className="relative h-80 w-full overflow-hidden rounded-lg border border-border bg-background"
        role="region"
        aria-label="Mappa interattiva delle richieste nelle vicinanze"
      >
        <div
          className="relative h-full w-full transition-transform duration-200"
          style={{ transform: `scale(${zoom})` }}
        >
          {/* Concentric radius rings */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-64 w-64 rounded-full border border-dashed border-secondary" />
            <div className="absolute h-40 w-40 rounded-full border border-dashed border-secondary" />
            <div className="flex items-center gap-1 rounded-full bg-secondary-soft px-3 py-1 text-sm font-medium text-secondary-strong">
              <Navigation className="h-3.5 w-3.5" />
              {centerLabel}
            </div>
          </div>

          {/* Approximate request pins positioned deterministically from lat/lng or ID */}
          {requests.map((req, idx) => {
            const angle = ((idx * 137.5) % 360) * (Math.PI / 180);
            const distRatio =
              typeof req.distance_km === "number"
                ? Math.min(0.85, Math.max(0.2, req.distance_km / Math.max(radiusKm, 1)))
                : 0.45 + (idx % 3) * 0.12;
            const leftPct = 50 + Math.cos(angle) * distRatio * 38;
            const topPct = 50 + Math.sin(angle) * distRatio * 38;
            const isSelected = selectedRequest?.id === req.id;

            return (
              <button
                key={req.id}
                type="button"
                onClick={() => setSelectedId(req.id)}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className={`-translate-x-1/2 -translate-y-1/2 absolute flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium shadow-sm transition ${
                  isSelected
                    ? "z-10 border-primary-strong bg-primary-strong text-primary-foreground"
                    : "border-input bg-card text-foreground hover:bg-primary-soft"
                }`}
              >
                <MapPin className="h-4 w-4 shrink-0" />
                <span className="max-w-32 truncate">{req.approximate_area}</span>
              </button>
            );
          })}
        </div>
      </div>

      {selectedRequest && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-background p-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-primary-strong">
              {CATEGORY_LABELS[selectedRequest.category].label} · {selectedRequest.city} ({selectedRequest.approximate_area})
              {typeof selectedRequest.distance_km === "number"
                ? ` · ~${selectedRequest.distance_km} km`
                : ""}
            </p>
            <p className="font-semibold text-foreground">{selectedRequest.title}</p>
            <p className="text-sm text-muted-foreground line-clamp-2">
              {selectedRequest.description}
            </p>
          </div>
          <Button onClick={() => onSelectRequest(selectedRequest)}>
            Apri dettagli
          </Button>
        </div>
      )}
    </div>
  );
}
