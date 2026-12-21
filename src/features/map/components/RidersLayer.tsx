import React from 'react';
import MapboxGL from '../../../utils/MapboxConfig';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Props {
  featureCollection: GeoJSON.FeatureCollection<GeoJSON.Point>;
  onRiderPress?:     (userId: string) => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

/**
 * GPU-rendered rider markers via Mapbox layers.
 *
 * Why Mapbox layers instead of PointAnnotation:
 *   - PointAnnotation creates a React Native View per rider → crashes at 15+ riders
 *   - CircleLayer and SymbolLayer render natively on the GPU at 60fps
 *   - Marker styling stays data-driven and lightweight
 *
 * Layer order (bottom → top):
 *   riderDots   — compact marker badge
 *   riderGlyphs — emoji marker
 *   riderLabels — userName + speedKmh text below each icon
 *
 * Pipeline: useRiderInterpolation (featureCollection) → [THIS COMPONENT] → GPU
 */
export function RidersLayer({ featureCollection, onRiderPress }: Props): React.ReactElement {
  return (
    <MapboxGL.ShapeSource
      id="ridersSource"
      shape={featureCollection}
      onPress={(e) => {
        const userId = e.features?.[0]?.properties?.userId as string | undefined;
        if (userId) onRiderPress?.(userId);
      }}
    >
      {/* ── COMPACT MARKER BADGE ───────────────────────────────────── */}
      <MapboxGL.CircleLayer
        id="riderDots"
        style={{
          circleRadius: ['case', ['get', 'isSOS'], 9, ['case', ['get', 'isLeader'], 8, 7]] as any,
          circleColor: ['case',
            ['get', 'isSOS'], '#FF453A',
            ['case', ['get', 'isLeader'], '#FF8C33', '#2EC99A']
          ] as any,
          circleStrokeColor: '#FFFFFF',
          circleStrokeWidth: 2,
          circleOpacity: 0.95,
          circlePitchAlignment: 'map',
        }}
      />

      {/* ── EMOJI MARKER ───────────────────────────────────────────── */}
      <MapboxGL.SymbolLayer
        id="riderGlyphs"
        style={{
          textField: ['case',
            ['get', 'isSOS'], '🚨',
            ['get', 'isLeader'], '👑',
            '🧭'
          ] as any,
          textFont: ['Arial Unicode MS Regular'],
          textSize: 12,
          textAllowOverlap: true,
          textIgnorePlacement: true,
          textAnchor: 'center',
          textOffset: [0, -0.05] as any,
          textColor: ['case',
            ['get', 'isSOS'], '#FFFFFF',
            '#FFFFFF'
          ] as any,
        }}
      />

      {/* ── NAME + SPEED LABEL ──────────────────────────────────────── */}
      <MapboxGL.SymbolLayer
        id="riderLabels"
        style={{
          // Two-line label: "RiderName\n85 km/h"
          textField: ['concat',
            ['get', 'userName'], '\n',
            ['to-string', ['get', 'speedKmh']], ' km/h'
          ] as any,
          textSize:       11,
          textFont:       ['DIN Offc Pro Medium', 'Arial Unicode MS Regular'],
          textHaloColor:  '#000000',
          textHaloWidth:  1.8,
          textOffset:     [0, 1.8] as any,  // Below the marker
          textAnchor:     'top',

          // Labels de-conflict automatically — icon always shows even if label is hidden
          textAllowOverlap: false,
          textOptional:     true,

          // Speed-dependent colour: green < 60, yellow 60-100, red > 100
          // cast required: Mapbox conditional expression not typed in RN SDK
          textColor: ['case',
            ['<', ['get', 'speedKmh'], 60],  '#4ADE80',  // green — safe
            ['<', ['get', 'speedKmh'], 100], '#FCD34D',  // yellow — caution
            '#F87171'                                     // red — over limit
          ] as any,
        }}
      />
    </MapboxGL.ShapeSource>
  );
}
