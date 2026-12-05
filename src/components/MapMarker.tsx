import React from 'react';

export type MapMarkerCategory = 'village' | 'ruin' | 'custom';

export interface MapMarkerData {
  id: string;
  label: string;
  x: number;
  z: number;
  category: MapMarkerCategory;
  color: string;
}

export interface MapMarkerHudRefs {
  arrowEl: HTMLSpanElement | null;
  distanceEl: HTMLSpanElement | null;
  cardinalEl: HTMLSpanElement | null;
  arrivedBadgeEl: HTMLSpanElement | null;
}

interface MapMarkerPanelProps {
  activeMarker: MapMarkerData | null;
  playerPos: { x: number; z: number };
  onClearMarker: () => void;
  formatDistance: (meters: number) => string;
  getCardinal: (dx: number, dz: number) => string;
  getBearingDeg: (dx: number, dz: number) => number;
}

const CATEGORY_LABELS: Record<MapMarkerCategory, string> = {
  village: 'Vila',
  ruin: 'Ruína',
  custom: 'Pin no Mapa',
};

export const MapMarkerPanel: React.FC<MapMarkerPanelProps> = React.memo(({
  activeMarker,
  playerPos,
  onClearMarker,
  formatDistance,
  getCardinal,
  getBearingDeg,
}) => {
  const activeDx = activeMarker ? activeMarker.x - playerPos.x : 0;
  const activeDz = activeMarker ? activeMarker.z - playerPos.z : 0;
  const activeDist = activeMarker ? Math.round(Math.hypot(activeDx, activeDz)) : 0;
  const activeCardinal = activeMarker ? getCardinal(activeDx, activeDz) : 'N';
  const activeBearingDeg = activeMarker ? getBearingDeg(activeDx, activeDz) : 0;

  return (
    <div className="map-legible-ui border-2 border-[#121316] bg-[#DFD2B7] p-2.5 shadow-[3px_3px_0_#121316] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center justify-center w-5 h-5 bg-[#1B263B] border border-[#121316] text-[11px] text-[#FACC15] font-extrabold">
            ⌖
          </span>
          <div>
            <div className="text-xs font-extrabold text-[#121316] leading-tight">
              Marcador de Mapa &amp; Guia
            </div>
            <div className="text-[10.5px] font-semibold text-[#121316]/85 leading-tight">
              Clique no mapa acima ou em uma vila abaixo para fixar o destino
            </div>
          </div>
        </div>

        {activeMarker && (
          <button
            type="button"
            onClick={onClearMarker}
            className="woodblock-btn px-2.5 py-1 bg-[#8B1E24] text-[#F5ECD9] text-[11px] font-extrabold cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
          >
            ✕ Desativar Marcador
          </button>
        )}
      </div>

      {activeMarker ? (
        <div className="p-2 border-2 border-[#121316] bg-[#1B263B] text-[#E6DCC8] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 bg-[#121316] border border-[#C5A059]/60 map-text-outline-sm"
                style={{ color: activeMarker.color }}
              >
                {CATEGORY_LABELS[activeMarker.category]}
              </span>
              <span
                className="text-xs sm:text-[13px] font-extrabold truncate map-text-outline"
                style={{ color: activeMarker.color }}
              >
                {activeMarker.label}
              </span>
            </div>
            <div className="text-[11px] font-mono-tabular font-bold text-[#E6DCC8] mt-0.5">
              Destino X:{Math.round(activeMarker.x)}m · Z:{Math.round(activeMarker.z)}m
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-xs font-mono-tabular font-extrabold text-[#FACC15] map-text-outline-sm">
              {activeDist <= 10 ? '✓ No local' : formatDistance(activeDist)}
            </div>
            <div
              className="text-[11px] font-extrabold flex items-center justify-end gap-1 map-text-outline-sm"
              style={{ color: activeMarker.color }}
            >
              <span
                className="inline-block"
                style={{ transform: `rotate(${activeBearingDeg}deg)` }}
              >
                ▲
              </span>
              <span>Rumo {activeCardinal}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="px-2.5 py-1.5 border border-dashed border-[#121316]/60 bg-[#E6DCC8] text-[11px] font-semibold text-[#121316]">
          Nenhum marcador ativo. Clique em qualquer ponto do mapa ou em uma vila abaixo.
        </div>
      )}
    </div>
  );
});

interface MapMarkerHudCompassProps {
  marker: MapMarkerData;
  hudRefs: React.MutableRefObject<MapMarkerHudRefs>;
  onClearMarker: () => void;
  onOpenMap: () => void;
}

export const MapMarkerHudCompass: React.FC<MapMarkerHudCompassProps> = React.memo(({
  marker,
  hudRefs,
  onClearMarker,
  onOpenMap,
}) => {
  return (
    <div
      data-ui-modal="true"
      className="pointer-events-auto max-w-[94vw] map-legible-ui shrink-0"
    >
      <div className="washi-dark border-2 border-[#121316] shadow-[3px_3px_0_#121316] px-2.5 py-1 flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenMap}
          title="Abrir Mapa"
          className="flex items-center gap-2 cursor-pointer text-left min-w-0 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
        >
          <span
            className="inline-flex items-center justify-center w-6 h-6 bg-[#121316] border border-[#C5A059] shrink-0"
            style={{ color: marker.color }}
          >
            <span
              ref={(el) => {
                hudRefs.current.arrowEl = el;
              }}
              className="inline-block text-sm font-black leading-none map-text-outline-sm"
              style={{ transform: 'rotate(0deg)' }}
            >
              ▲
            </span>
          </span>

          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span
                className="text-[11px] sm:text-xs font-extrabold truncate max-w-[140px] sm:max-w-[200px] map-text-outline-sm"
                style={{ color: marker.color }}
              >
                {marker.label}
              </span>
              <span
                ref={(el) => {
                  hudRefs.current.arrivedBadgeEl = el;
                }}
                className="hidden text-[10px] font-extrabold text-[#34D399] map-text-outline-sm shrink-0"
              >
                ✓ Chegou
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10.5px] font-mono-tabular font-extrabold text-[#F5ECD9]">
              <span
                ref={(el) => {
                  hudRefs.current.distanceEl = el;
                }}
              >
                -- m
              </span>
              <span className="text-[#C5A059]">·</span>
              <span
                ref={(el) => {
                  hudRefs.current.cardinalEl = el;
                }}
                className="text-[#FACC15] map-text-outline-sm"
              >
                Rumo N
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onClearMarker}
          title="Desativar Marcador"
          className="woodblock-btn px-1.5 py-0.5 bg-[#8B1E24] text-[#F5ECD9] text-[10px] font-extrabold cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
        >
          ✕
        </button>
      </div>
    </div>
  );
});
