/**
 * MapScreen.tsx — RideSync  FINAL MERGED
 *
 * Base:  original MapScreen.tsx (your file — all hook wiring preserved 100%)
 * Layer: v3 premium redesign (theme system, style switching, alert banners,
 *         map settings sheet, chat speed dial, lucide icons, HUD improvements)
 *
 * Breaking changes resolved:
 *   ✅  NavigationHUD receives 4 new props: speedLimit, isLeader, theme, onAddAlert
 *   ✅  lucide-react-native imports clearly marked (run: yarn add lucide-react-native)
 *   ✅  Demo alerts removed — real socket wiring only
 *   ✅  Terrain gated behind render3D toggle (default false) — saves GPU
 *   ✅  Route remaining color: '#4A90E2' (blue, matches reference images)
 *   ✅  Self marker converted to compact emoji badge
 *   ✅  3D Terrain always-on bug from original → now user-controlled
 *
 * Hook wiring: 100% identical to original
 *   useRiderInterpolation → featureCollection → RidersLayer (GPU)
 *   useNavigationCamera   → cameraRef → Camera component
 *   useRoute              → RouteData → ShapeSource route line
 *   useNavigation(route)  → NavigationState → NavigationHUD
 *   useLocation           → publishPosition + currentPosition → STOMP + self marker
 *   useRideSocket         → onRiderPosition → useRiderInterpolation.onRiderUpdate
 *
 * Layer order inside MapView (bottom → top):
 *   1. Route ShapeSource + LineLayer (completed grey / remaining blue)
 *   2. RidersLayer (compact marker badges + labels, GPU-rendered, 60fps)
 *   3. SelfEmojiMarker (current rider position)
 *
 * Z-Layer stack outside MapView (bottom → top):
 *   5.  Alert Banners
 *   6.  Search bar
 *   7.  Layers button (→ MapSettingsSheet)
 *   8.  Group button
 *   9.  Right column (zoom, recenter, overview, speed)
 *   10. NavigationHUD (bottom dock)
 *   11. ChatSpeedDial overlay
 *   12. MapSettingsSheet overlay
 */

import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
  Switch,
  Animated,
  InteractionManager,
  useColorScheme,
  Platform,
  Dimensions,
  Easing,
  LayoutAnimation,
  UIManager,
  Alert,
} from 'react-native';
import * as turf from '@turf/turf';
import MapboxGL from '../../../utils/MapboxConfig';
import { useNavigation as useStackNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigation/AppNavigator';
import { apiClient } from '../../../api/rest/client';

type StackNav = NativeStackNavigationProp<RootStackParamList, 'Map'>;


// ── Lucide Icons — run: yarn add lucide-react-native ─────────────────────────
import {
  Layers,
  Users,
  MessageCircle,
  X,
  MapPin,
  Fuel,
  Coffee,
  Hotel,
  Mountain,
  HeartPulse,
  AlertTriangle,
  Siren,
  Share2,
  Mic,
  Phone,
  ChevronDown,
  ChevronUp,
  Plus,
  Minus,
  LocateFixed,
  Maximize2,
  Download,
  Gauge,
  Zap,
  Navigation,
} from 'lucide-react-native';

// ── Hooks ─────────────────────────────────────────────────────────────────────
import { useApp } from '../../../context/AppContext';
import { useRide } from '../../../context/RideContext';
import { useRideSocket } from '../../../api/websocket/useRideSocket';
import { useLocation } from '../hooks/useLocation';
import { useRiderInterpolation } from '../hooks/useRiderInterpolation';
import { useRoute } from '../hooks/useRoute';
import { useNavigation } from '../hooks/useNavigation';
import { useNavigationCamera } from '../hooks/useNavigationCamera';
import type { CameraMode } from '../hooks/useNavigationCamera';
import { useSocketHealth } from '../../../hooks/useSocketHealth';
import type {
  RiderPositionMessage,
  SafetyAlert,
  Hazard,
  RideRouteUpdate,
  RideStatusUpdate,
} from '../../../api/websocket/useRideSocket';
import { hydrateRideFromPayload, normalizeRouteGeoJSON } from '../../ride/utils/ridePayload';

// ── Components ────────────────────────────────────────────────────────────────
import { RidersLayer } from '../components/RidersLayer';
import { NavigationDirectionBanner } from '../components/NavigationDirectionBanner';
import { SelfEmojiMarker } from '../components/SelfEmojiMarker';
import { NavigationHUD } from '../components/NavigationHUD';
import { GroupMatrixSheet } from '../components/GroupMatrixSheet';
import { PackLeaderboardSheet, LeaderboardRider } from '../../ride/components/PackLeaderboardSheet';
import { calculateBearing } from '../../../utils/geoUtils';

const { height: SCREEN_H } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

// ═════════════════════════════════════════════════════════════════════════════
// DESIGN TOKENS — LIGHT & DARK
// ═════════════════════════════════════════════════════════════════════════════

const LIGHT_THEME = {
  surface: '#FFFFFF',
  surfaceSheet: 'rgba(255,255,255,0.95)',
  surfaceGlass: 'rgba(255,255,255,0.82)',
  surfaceElevated: '#F5F5F7',
  surfaceSub: '#F2F2F7',
  surfaceDark: '#1C1C1E',
  border: 'rgba(0,0,0,0.09)',
  borderStrong: 'rgba(0,0,0,0.15)',
  divider: 'rgba(0,0,0,0.06)',
  textPrimary: '#000000',
  textSecondary: '#6C6C70',
  textTertiary: '#AEAEB2',
  brand: '#F97316',
  brandGlow: 'rgba(249,115,22,0.22)',
  brandSoft: 'rgba(249,115,22,0.10)',
  success: '#34C759',
  danger: '#FF3B30',
  warning: '#FFCC00',
  info: '#0A84FF',
  overlay: 'rgba(0,0,0,0.40)',
} as const;

export const DARK_THEME = {
  surface: '#1C1C1E',
  surfaceSheet: 'rgba(28,28,30,0.92)',
  surfaceGlass: 'rgba(38,38,42,0.72)',
  surfaceElevated: '#2C2C2E',
  surfaceSub: '#323236',
  surfaceDark: '#0D0D0D',
  border: 'rgba(255,255,255,0.09)',
  borderStrong: 'rgba(255,255,255,0.15)',
  divider: 'rgba(255,255,255,0.06)',
  textPrimary: '#FFFFFF',
  textSecondary: '#AEAEB2',
  textTertiary: '#636366',
  brand: '#F97316',
  brandGlow: 'rgba(249,115,22,0.28)',
  brandSoft: 'rgba(249,115,22,0.10)',
  success: '#30D158',
  danger: '#FF453A',
  warning: '#FFD60A',
  info: '#0A84FF',
  overlay: 'rgba(0,0,0,0.60)',
} as const;

export type Theme = Record<keyof typeof DARK_THEME, string>;

// ═════════════════════════════════════════════════════════════════════════════
// MAP STYLE OPTIONS
// ═════════════════════════════════════════════════════════════════════════════

const MAP_STYLE_OPTIONS = [
  { id: 'outdoors', label: 'OUTDOORS', url: 'mapbox://styles/mapbox/outdoors-v12', pro: false },
  { id: 'satellite', label: 'SATELLITE', url: 'mapbox://styles/mapbox/satellite-streets-v12', pro: false },
  { id: 'streets', label: 'STREETS', url: 'mapbox://styles/mapbox/streets-v12', pro: false },
  { id: 'dark', label: 'DARK', url: 'mapbox://styles/mapbox/dark-v11', pro: false },
  { id: 'light', label: 'LIGHT', url: 'mapbox://styles/mapbox/light-v11', pro: false },
  { id: 'navigation', label: 'NAV', url: 'mapbox://styles/mapbox/navigation-day-v1', pro: true },
] as const;

// ═════════════════════════════════════════════════════════════════════════════
// CHAT QUICK ACTIONS
// ═════════════════════════════════════════════════════════════════════════════

const CHAT_ACTIONS = [
  { id: 'sos', Icon: Siren, label: 'SOS Alert', desc: 'Emergency broadcast', color: '#FF453A' },
  { id: 'hazard', Icon: AlertTriangle, label: 'Hazard', desc: 'Report road hazard', color: '#FFD60A' },
  { id: 'location', Icon: Share2, label: 'Share Location', desc: 'Drop a location pin', color: '#0A84FF' },
  { id: 'pitstop', Icon: Fuel, label: 'Pit Stop', desc: 'Suggest a break', color: '#30D158' },
  { id: 'voice', Icon: Mic, label: 'Voice Note', desc: 'Send a voice update', color: '#BF5AF2' },
  { id: 'message', Icon: MessageCircle, label: 'Message', desc: 'Open group chat', color: '#F97316' },
  { id: 'leader', Icon: Phone, label: 'Call Leader', desc: 'Voice call leader', color: '#64D2FF' },
] as const;

// ═════════════════════════════════════════════════════════════════════════════
// ALERT SYSTEM
// ═════════════════════════════════════════════════════════════════════════════

export interface AlertItem {
  id: string;
  type: 'speed' | 'hazard' | 'sos' | 'chat' | 'system';
  title: string;
  message: string;
  timestamp: number;
  coords?: [number, number];
  actionLabel?: string;
}

function AlertBanner({
  alert,
  T,
  onDismiss,
  onPress,
}: {
  alert: AlertItem;
  T: Theme;
  onDismiss: (id: string) => void;
  onPress?: (alert: AlertItem) => void;
}) {
  const slideY = useRef(new Animated.Value(-100)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Slide in
    Animated.parallel([
      Animated.spring(slideY, { toValue: 0, useNativeDriver: true, tension: 120, friction: 12 }),
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();
    // Auto-dismiss
    const t = setTimeout(() => {
      Animated.parallel([
        Animated.timing(slideY, { toValue: -100, duration: 280, useNativeDriver: true }),
        Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]).start(() => onDismiss(alert.id));
    }, 5000);
    return () => clearTimeout(t);
  }, []);

  const accent =
    alert.type === 'sos' ? T.danger :
      alert.type === 'hazard' ? T.warning :
        alert.type === 'speed' ? T.warning :
          alert.type === 'chat' ? T.brand : T.info;

  const Icon =
    alert.type === 'sos' ? Siren :
      alert.type === 'hazard' ? AlertTriangle :
        alert.type === 'speed' ? Zap :
          alert.type === 'chat' ? MessageCircle : Zap;

  const content = (
    <Animated.View
      style={[
        alertSt.banner,
        {
          backgroundColor: T.surfaceGlass,
          borderColor: T.border,
          transform: [{ translateY: slideY }],
          opacity: fade,
        },
      ]}
    >
      {/* Accent strip */}
      <View style={[alertSt.strip, { backgroundColor: accent }]} />
      {/* Icon */}
      <View style={alertSt.iconWrap}>
        <Icon size={17} color={accent} />
      </View>
      {/* Text */}
      <View style={alertSt.textWrap}>
        <Text style={[alertSt.title, { color: T.textPrimary }]} numberOfLines={1}>
          {alert.title}
        </Text>
        <Text style={[alertSt.msg, { color: T.textSecondary }]} numberOfLines={1}>
          {alert.message}
        </Text>
        {alert.actionLabel && (
          <Text style={[alertSt.action, { color: accent }]} numberOfLines={1}>
            {alert.actionLabel}
          </Text>
        )}
      </View>
      {/* Dismiss */}
      <TouchableOpacity
        onPress={() => onDismiss(alert.id)}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      >
        <X size={14} color={T.textTertiary} />
      </TouchableOpacity>
    </Animated.View>
  );

  if (!onPress || !alert.coords) return content;

  return (
    <TouchableOpacity activeOpacity={0.88} onPress={() => onPress(alert)}>
      {content}
    </TouchableOpacity>
  );
}

const alertSt = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  strip: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  iconWrap: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center', justifyContent: 'center',
    marginRight: 11,
  },
  textWrap: { flex: 1, marginRight: 8 },
  title: { fontSize: 13, fontWeight: '700' },
  msg: { fontSize: 12, marginTop: 2 },
  action: { fontSize: 11, fontWeight: '800', marginTop: 3, letterSpacing: 0.2 },
});

// ═════════════════════════════════════════════════════════════════════════════
// MAP SETTINGS SHEET
// ═════════════════════════════════════════════════════════════════════════════

interface SettingsSheetProps {
  visible: boolean;
  T: Theme;
  activeStyleId: string;
  render3D: boolean;
  aiScout: boolean;
  liveRide: boolean;
  offRoute: boolean;
  zoomBtns: boolean;
  traffic: boolean;
  speedLimit: number;
  onClose(): void;
  onStyleChange(id: string, url: string): void;
  onToggle(key: string, val: boolean | number): void;
  onExit?(): void;
}

function MapSettingsSheet(p: SettingsSheetProps) {
  const slideY = useRef(new Animated.Value(SCREEN_H)).current;
  const [section, setSection] = useState<string>('style');

  useEffect(() => {
    Animated.spring(slideY, {
      toValue: p.visible ? 0 : SCREEN_H,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  }, [p.visible]);

  if (!p.visible) return null;

  const T = p.T;

  // ── Helpers ──
  const Row = ({
    label, badge, right, onPress, sub,
  }: {
    label: string;
    badge?: 'PRO' | 'NEW';
    right?: React.ReactNode;
    onPress?: () => void;
    sub?: string;
  }) => (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      style={stSt.row}
    >
      <View style={{ flex: 1, gap: 2, marginRight: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Text style={[stSt.rowLabel, { color: T.textPrimary }]}>{label}</Text>
          {badge === 'PRO' && (
            <View style={[stSt.badge, { borderColor: T.brand }]}>
              <Text style={[stSt.badgeTxt, { color: T.brand }]}>PRO</Text>
            </View>
          )}
          {badge === 'NEW' && (
            <View style={[stSt.badge, { borderColor: T.textPrimary, backgroundColor: T.textPrimary }]}>
              <Text style={[stSt.badgeTxt, { color: T.surfaceDark }]}>NEW</Text>
            </View>
          )}
        </View>
        {sub && <Text style={[stSt.rowSub, { color: T.textTertiary }]}>{sub}</Text>}
      </View>
      {right}
    </TouchableOpacity>
  );

  const Sw = ({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) => (
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ false: T.surfaceSub, true: T.brand }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={T.surfaceSub}
    />
  );

  const SectionHead = ({ title, id }: { title: string; id: string }) => (
    <TouchableOpacity
      style={[stSt.sectionHead, { borderBottomColor: T.divider }]}
      onPress={() => setSection(section === id ? '' : id)}
      activeOpacity={0.8}
    >
      <Text style={[stSt.sectionTitle, { color: T.textPrimary }]}>{title}</Text>
      {section === id
        ? <ChevronUp size={17} color={T.textSecondary} />
        : <ChevronDown size={17} color={T.textSecondary} />
      }
    </TouchableOpacity>
  );

  return (
    <TouchableWithoutFeedback onPress={p.onClose}>
      <View style={[StyleSheet.absoluteFillObject, { zIndex: 200 }]}>
        {/* Backdrop */}
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: T.overlay }]} />

        <TouchableWithoutFeedback onPress={() => { }}>
          <Animated.View
            style={[
              stSt.sheet,
              { backgroundColor: T.surfaceSheet, transform: [{ translateY: slideY }] },
            ]}
          >
            {/* Handle */}
            <View style={{ alignItems: 'center', paddingTop: 12, paddingBottom: 4 }}>
              <View style={[stSt.handle, { backgroundColor: T.textTertiary }]} />
            </View>

            {/* Header */}
            <View style={stSt.sheetHdr}>
              <Text style={[stSt.sheetTitle, { color: T.textPrimary }]}>Map Settings</Text>
              <TouchableOpacity
                onPress={p.onClose}
                style={[stSt.closeBtn, { backgroundColor: T.surfaceSub }]}
                activeOpacity={0.7}
              >
                <X size={16} color={T.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}>

              {/* ── MAP STYLE ─────────────────────────────────────── */}
              <SectionHead title="Map Style" id="style" />
              {section === 'style' && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}
                  contentContainerStyle={stSt.stylePicker}>
                  {MAP_STYLE_OPTIONS.map(s => {
                    const active = p.activeStyleId === s.id;
                    return (
                      <TouchableOpacity key={s.id} onPress={() => p.onStyleChange(s.id, s.url)}
                        style={stSt.styleCard} activeOpacity={0.8}>
                        <View style={[stSt.styleThumb, {
                          borderColor: active ? T.brand : T.border,
                          backgroundColor: active ? T.brandSoft : T.surfaceSub,
                        }]}>
                          {s.pro && (
                            <View style={[stSt.proBadge, { backgroundColor: T.brand }]}>
                              <Text style={stSt.proBadgeTxt}>PRO</Text>
                            </View>
                          )}
                          {active && (
                            <View style={[stSt.activeDot, { backgroundColor: T.brand }]} />
                          )}
                        </View>
                        <Text style={[stSt.styleLabel,
                        { color: active ? T.brand : T.textTertiary }]}>
                          {s.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              {/* ── DISPLAY ───────────────────────────────────────── */}
              <SectionHead title="Display" id="display" />
              {section === 'display' && (<>
                <Row label="3D Terrain" badge="PRO" sub="Extruded elevation on route"
                  right={<Sw value={p.render3D} onChange={v => p.onToggle('render3D', v)} />} />
                <Row label="AI Route Scout" badge="NEW" sub="Smart route suggestions"
                  right={<Sw value={p.aiScout} onChange={v => p.onToggle('aiScout', v)} />} />
                <Row label="Show Friend Locations" sub="LiveRIDE Friends on map"
                  right={<Sw value={p.liveRide} onChange={v => p.onToggle('liveRide', v)} />} />
                <Row label="Show Zoom Buttons"
                  right={<Sw value={p.zoomBtns} onChange={v => p.onToggle('zoomBtns', v)} />} />
              </>)}

              {/* ── SAFETY & NAVIGATION ───────────────────────────── */}
              <SectionHead title="Safety & Navigation" id="safety" />
              {section === 'safety' && (<>
                <Row label="Off-Route Alerts" sub="Warn when deviating from route"
                  right={<Sw value={p.offRoute} onChange={v => p.onToggle('offRoute', v)} />} />
                <Row label="Speed Limit Alert" sub="Warn when exceeding ride limit"
                  right={<Sw value={true} onChange={() => { }} />} />
                {/* Speed limit chips */}
                <View style={stSt.chipSection}>
                  <Text style={[stSt.chipLabel, { color: T.textSecondary }]}>
                    Ride Speed Limit: <Text style={{ color: T.brand, fontWeight: '800' }}>{p.speedLimit}</Text> km/h
                  </Text>
                  <View style={stSt.chipRow}>
                    {[60, 70, 80, 90, 100, 110, 120].map(v => (
                      <TouchableOpacity
                        key={v}
                        onPress={() => p.onToggle('speedLimit', v)}
                        style={[stSt.chip, {
                          backgroundColor: p.speedLimit === v ? T.brand : T.surfaceSub,
                          borderColor: p.speedLimit === v ? T.brand : T.border,
                        }]}
                        activeOpacity={0.8}
                      >
                        <Text style={{ color: p.speedLimit === v ? '#FFF' : T.textSecondary, fontSize: 13, fontWeight: '700' }}>
                          {v}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </>)}

              {/* ── TRAFFIC & WEATHER ─────────────────────────────── */}
              <SectionHead title="Traffic & Weather" id="traffic" />
              {section === 'traffic' && (<>
                <Row label="Traffic Overlay" badge="PRO" sub="Live congestion colours"
                  right={<Sw value={p.traffic} onChange={v => p.onToggle('traffic', v)} />} />
                <Row label="Rain Radar" badge="PRO" right={<Sw value={false} onChange={() => { }} />} />
                <Row label="Wind Speed" badge="PRO" right={<Sw value={false} onChange={() => { }} />} />
                <Row label="Temperature" badge="PRO" right={<Sw value={false} onChange={() => { }} />} />
              </>)}

              {/* ── POINTS OF INTEREST ────────────────────────────── */}
              <SectionHead title="Points of Interest" id="poi" />
              {section === 'poi' && (
                [
                  { label: 'Fuel Stations', Icon: Fuel },
                  { label: 'Food & Cafes', Icon: Coffee },
                  { label: 'Hotels', Icon: Hotel },
                  { label: 'Scenic Spots', Icon: Mountain },
                  { label: 'Hospitals', Icon: HeartPulse },
                ].map(poi => (
                  <Row key={poi.label} label={poi.label} badge="PRO"
                    right={<Sw value={false} onChange={() => { }} />} />
                ))
              )}

              {/* ── OFFLINE MAPS ──────────────────────────────────── */}
              <SectionHead title="Offline Maps" id="offline" />
              {section === 'offline' && (
                <View style={stSt.offlineWrap}>
                  <TouchableOpacity
                    style={[stSt.offlineBtn, { borderColor: T.border, backgroundColor: T.surfaceSub }]}
                    activeOpacity={0.8}
                  >
                    <Download size={16} color={T.brand} />
                    <Text style={[stSt.offlineBtnTxt, { color: T.textPrimary }]}>
                      Download Region for Offline
                    </Text>
                  </TouchableOpacity>
                  <Text style={[stSt.offlineHint, { color: T.textTertiary }]}>
                    Downloads route corridor + 10km buffer (~50–150 MB)
                  </Text>
                </View>
              )}

              {/* ── EXIT RIDE ── */}
              <View style={{ padding: 20, marginTop: 10 }}>
                <TouchableOpacity
                  style={[stSt.exitBtn, { backgroundColor: T.danger + '15', borderColor: T.danger + '40' }]}
                  onPress={() => {
                    Alert.alert(
                      "Leave Ride?",
                      "Are you sure you want to exit this group ride? You will stop sharing your location.",
                      [
                        { text: "Cancel", style: "cancel" },
                        {
                          text: "Leave Ride",
                          style: "destructive",
                          onPress: () => {
                            p.onClose();
                            // Access the navigation from the parent screen's context
                            // We will pass an onExit prop to MapSettingsSheet
                            if (p.onExit) p.onExit();
                          }
                        }
                      ]
                    );
                  }}
                  activeOpacity={0.7}
                >
                  <X size={18} color={T.danger} />
                  <Text style={[stSt.exitBtnTxt, { color: T.danger }]}>Exit Ride</Text>
                </TouchableOpacity>
              </View>

            </ScrollView>
          </Animated.View>
        </TouchableWithoutFeedback>
      </View>
    </TouchableWithoutFeedback>
  );
}

const stSt = StyleSheet.create({
  sheet: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    maxHeight: SCREEN_H * 0.85,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: -10 },
    elevation: 24,
  },
  handle: { width: 36, height: 4, borderRadius: 2 },
  sheetHdr: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 18, paddingBottom: 14 },
  sheetTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 13 },
  rowLabel: { fontSize: 15, fontWeight: '500' },
  rowSub: { fontSize: 12 },
  badge: { borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2, borderWidth: 1 },
  badgeTxt: { fontSize: 8, fontWeight: '800', letterSpacing: 0.8 },
  stylePicker: { paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  styleCard: { width: 80, alignItems: 'center', gap: 6 },
  styleThumb: { width: 80, height: 68, borderRadius: 12, borderWidth: 2, overflow: 'hidden', position: 'relative' },
  proBadge: { position: 'absolute', top: 6, right: 6, borderRadius: 3, paddingHorizontal: 4, paddingVertical: 2 },
  proBadgeTxt: { color: '#fff', fontSize: 7, fontWeight: '800' },
  activeDot: { position: 'absolute', bottom: 6, right: 6, width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: '#FFF' },
  styleLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  chipSection: { paddingHorizontal: 20, paddingVertical: 14 },
  chipLabel: { fontSize: 13, fontWeight: '500', marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  offlineWrap: { padding: 20 },
  offlineBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12, borderWidth: 1 },
  offlineBtnTxt: { fontSize: 14, fontWeight: '600' },
  offlineHint: { fontSize: 11, textAlign: 'center', marginTop: 8 },
  exitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12, borderWidth: 1 },
  exitBtnTxt: { fontSize: 14, fontWeight: '800' },
});

// ═════════════════════════════════════════════════════════════════════════════
// CHAT SPEED DIAL
// ═════════════════════════════════════════════════════════════════════════════

function ChatSpeedDial({
  visible,
  T,
  onClose,
  onAction,
}: {
  visible: boolean;
  T: Theme;
  onClose: () => void;
  onAction: (id: string) => void;
}) {
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: visible ? 1 : 0,
        duration: 180,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease),
      }),
      Animated.spring(scale, {
        toValue: visible ? 1 : 0.85,
        useNativeDriver: true,
        tension: 120,
        friction: 10,
      }),
    ]).start();
  }, [visible]);

  if (!visible) return null;

  return (
    <TouchableWithoutFeedback onPress={onClose}>
      <Animated.View style={[dialSt.overlay, { opacity: fade, backgroundColor: T.overlay }]}>
        <Animated.View
          style={[dialSt.container, { transform: [{ scale }], opacity: fade }]}
          pointerEvents="box-none"
        >
          {[...CHAT_ACTIONS].reverse().map(action => {
            const { Icon } = action;
            return (
              <TouchableOpacity
                key={action.id}
                onPress={() => { onAction(action.id); onClose(); }}
                style={dialSt.row}
                activeOpacity={0.85}
              >
                {/* Label chip */}
                <View style={[dialSt.chip, { backgroundColor: T.surface, borderColor: T.border }]}>
                  <Text style={[dialSt.chipTitle, { color: T.textPrimary }]}>{action.label}</Text>
                  <Text style={[dialSt.chipDesc, { color: T.textTertiary }]}>{action.desc}</Text>
                </View>
                {/* Icon circle */}
                <View style={[dialSt.iconCircle, { backgroundColor: action.color }]}>
                  <Icon size={20} color="#FFFFFF" strokeWidth={2.5} />
                </View>
              </TouchableOpacity>
            );
          })}
        </Animated.View>
      </Animated.View>
    </TouchableWithoutFeedback>
  );
}

const IOS_BOT = isIOS ? 34 : 0;
// FIX: IOS_TOP was referenced (line ~1265) but never defined — instant crash
const IOS_TOP = isIOS ? 54 : 24;

const dialSt = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 150 },
  container: {
    position: 'absolute',
    bottom: IOS_BOT + 190,
    right: 16,
    alignItems: 'flex-end',
    gap: 10,
    zIndex: 151,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chip: {
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, alignItems: 'flex-end',
    shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }, elevation: 4,
  },
  chipTitle: { fontSize: 13, fontWeight: '700' },
  chipDesc: { fontSize: 11, marginTop: 1 },
  iconCircle: {
    width: 48, height: 48, borderRadius: 24,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.28, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }, elevation: 6,
  },
});

// ═════════════════════════════════════════════════════════════════════════════
// CONSTANTS  (unchanged from original)
// ═════════════════════════════════════════════════════════════════════════════

const DEFAULT_CENTER: [number, number] = [73.8567, 18.5204]; // Pune
const STALE_CLEANUP_INTERVAL_MS = 10_000;
const SOS_MARKER_TTL_MS = 60 * 60 * 1000;
const SNAP_TO_ROUTE_MAX_M = 45;

MapboxGL.setTelemetryEnabled(false);

type SOSMarker = {
  id: string;
  userId: string;
  userName: string;
  coords: [number, number];
  timestamp: number;
};

function buildRouteWaypoints(routeGeoJSON: any): [number, number][] {
  const coords = routeGeoJSON?.geometry?.coordinates as [number, number][] | undefined;
  if (!Array.isArray(coords) || coords.length <= 2) return [];

  if (coords.length > 20) {
    const step = Math.max(1, Math.floor(coords.length / 21));
    const sampled: [number, number][] = [];
    for (let i = step; i < coords.length - step; i += step) {
      sampled.push(coords[i]);
    }
    return sampled.slice(0, 20);
  }

  return coords.slice(1, -1);
}

function getSnappedPosition(raw: [number, number] | null, routeGeoJSON: any): [number, number] | null {
  if (!raw) return null;

  const coords = routeGeoJSON?.geometry?.coordinates as [number, number][] | undefined;
  if (!Array.isArray(coords) || coords.length < 2) return raw;

  try {
    const line = turf.lineString(coords);
    const nearest = turf.nearestPointOnLine(line, turf.point(raw), { units: 'meters' });
    const distanceM = Number(nearest.properties?.dist ?? Number.POSITIVE_INFINITY);
    return distanceM <= SNAP_TO_ROUTE_MAX_M
      ? nearest.geometry.coordinates as [number, number]
      : raw;
  } catch {
    return raw;
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN MAP SCREEN
// ═════════════════════════════════════════════════════════════════════════════

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export function MapScreen() {
  const scheme = useColorScheme();
  const T = scheme === 'dark' ? DARK_THEME : LIGHT_THEME;
  const navigation = useStackNavigation<StackNav>();

  // FIX: Removed the redundant double-permission block that was causing ANR.
  // useLocation.startTracking() already handles foreground + background permissions.
  // Firing two sequential permission dialogs here while Mapbox is also initializing
  // blocks Android's main thread >5 seconds \u2014 Android's watchdog kills the app.
  // Map renders unconditionally; GPS starts after InteractionManager fires (line ~989).

  // ── Map settings state ──────────────────────────────────────────────────
  const [activeStyleId, setActiveStyleId] = useState('dark');
  // Always start in Dark — prevents green terrain on emulator
  const [activeStyleUrl, setActiveStyleUrl] = useState(MapboxGL.StyleURL.Dark);
  const [render3D, setRender3D] = useState(false);   // ← was always-on in original (perf bug fixed)
  const [aiScout, setAiScout] = useState(true);
  const [liveRide, setLiveRide] = useState(true);
  const [offRoute, setOffRoute] = useState(true);
  const [zoomBtns, setZoomBtns] = useState(true);
  const [traffic, setTraffic] = useState(false);
  const [speedLimit, setSpeedLimit] = useState(80);

  // ── Overlay visibility ──────────────────────────────────────────────────
  const [showSettings, setShowSettings] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showGroup, setShowGroup] = useState(false);
  const [isLeaderboardVisible, setIsLeaderboardVisible] = useState(false);

  // ── Socket Health ────────────────────────────────────────────────────────
  const { health: socketHealth, pingReceived } = useSocketHealth();

  // ── Alert banners ───────────────────────────────────────────────────────
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const alertIdRef = useRef(0);

  // ── Ride HUD State ──────────────────────────────────────────────────────
  const [rideState, setRideState] = useState<'active' | 'paused'>('active');

  const togglePauseState = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setRideState(prev => (prev === 'active' ? 'paused' : 'active'));
  }, []);

  // ── Hazards ─────────────────────────────────────────────────────────────
  const [hazards, setHazards] = useState<Hazard[]>([]);
  const [sosMarkers, setSosMarkers] = useState<SOSMarker[]>([]);
  const [emergencyTarget, setEmergencyTarget] = useState<SOSMarker | null>(null);
  const pendingAutoStartRef = useRef(false);
  const hazardGeoJSON = useMemo(() => {
    return {
      type: 'FeatureCollection',
      features: hazards.map(h => ({
        type: 'Feature',
        id: h.id,
        geometry: { type: 'Point', coordinates: h.coords },
        properties: { id: h.id, reporterId: h.reporterId, timestamp: h.timestamp }
      }))
    } as GeoJSON.FeatureCollection<GeoJSON.Point>;
  }, [hazards]);
  const sosGeoJSON = useMemo(() => {
    return {
      type: 'FeatureCollection',
      features: sosMarkers.map(s => ({
        type: 'Feature',
        id: s.id,
        geometry: { type: 'Point', coordinates: s.coords },
        properties: {
          id: s.id,
          userId: s.userId,
          userName: s.userName,
          timestamp: s.timestamp,
        },
      })),
    } as GeoJSON.FeatureCollection<GeoJSON.Point>;
  }, [sosMarkers]);

  // ── Ride context  (identical to original) ───────────────────────────────
  const { currentRide, user } = useApp();
  const ride = useRide();
  const rideId = currentRide?.id ?? '';
  const userId = user?.id ?? '';
  const userName = user?.name ?? 'Rider';
  const isLeader = currentRide?.leaderId === userId;

  useEffect(() => {
    if (currentRide?.speedLimit) {
      setSpeedLimit(currentRide.speedLimit);
    }
  }, [currentRide?.speedLimit]);

  // ── Interpolation engine  (identical to original) ───────────────────────
  const { onRiderUpdate, featureCollection, removeStaleRiders } = useRiderInterpolation();

  // ── Camera  (identical to original) ─────────────────────────────────────
  const { cameraRef, enterNavigationMode, enterOverviewMode, flyToSOS, recenterOnUser } =
    useNavigationCamera();
  const [cameraMode, setCameraMode] = useState<CameraMode>('overview');
  const [cameraZoom, setCameraZoom] = useState(12);
  const [cameraPitch, setCameraPitch] = useState(45);
  const [isTrackingLocked, setIsTrackingLocked] = useState(true);
  // Tracks whether we've already shown the initial route overview on mount
  const initialOverviewDone = useRef(false);
  // FIX: This ref was used (lines ~984, ~990) but never declared — instant Hermes crash
  const initialRouteFetched = useRef(false);

  // Calculate the best starting location immediately
  // NOTE: currentPosition is declared later by useLocation (line ~936).
  // We only use ride.startCoords or DEFAULT_CENTER here to avoid a hoisting crash in Hermes.
  const initialCenter = useMemo(() => {
    if (ride.startCoords) return ride.startCoords as [number, number];
    return DEFAULT_CENTER;
  }, [ride.startCoords]);

  // ── Route + Navigation ───────────────────────────────────────────────────
  const { route, fetchRoute, clearRoute } = useRoute();
  const nav = useNavigation(route);
  const hasNavigationRoute = Boolean(route);
  const hasVisibleRoute = Boolean(route || ride.routeGeoJSON);
  const rideBadge =
    currentRide?.status === 'active'
      ? hasVisibleRoute
        ? 'Route ready'
        : 'Active ride'
      : currentRide?.status === 'waiting'
        ? 'Waiting for leader'
        : 'Ride complete';
  const [mySpeedKmh, setMySpeedKmh] = useState(0);
  const [isSOS, setIsSOS] = useState(false);

  // STOMP publisher bridge to avoid hoisting/circular dependency
  const publishPosRef = useRef<any>(null);

  // ── GPS location tracking (moved above usages to prevent hoisting errors) ─
  const { startTracking, stopTracking, currentPosition, currentHeading } = useLocation({
    rideId,
    userId,
    userName,
    isLeader,
    isSOS,
    publishPosition: useCallback((msg: any) => publishPosRef.current?.(msg), []),
    onSpeedUpdate: setMySpeedKmh,
    onLocationUpdate: useCallback((lon: number, lat: number) => {
      nav.updatePosition(lon, lat);
    }, [nav.updatePosition]),
  });

  const displayPosition = useMemo(() => {
    const routeForSnapping = route
      ? { type: 'Feature', geometry: route.geometry, properties: {} }
      : ride.routeGeoJSON;
    return getSnappedPosition(currentPosition, routeForSnapping);
  }, [currentPosition, route, ride.routeGeoJSON]);

  const arrowRotation = useMemo(() => {
    if (!currentPosition || !ride.endCoords) return 0;
    const bearingToDest = calculateBearing(
      currentPosition[0], currentPosition[1],
      ride.endCoords[0], ride.endCoords[1]
    );
    const mapBearing = cameraMode === 'navigation' ? currentHeading : 0;
    return bearingToDest - mapBearing;
  }, [currentPosition, ride.endCoords, cameraMode, currentHeading]);

  // ── Alert helpers ────────────────────────────────────────────────────────
  const addAlert = useCallback((
    type: AlertItem['type'],
    title: string,
    message: string,
    options?: Pick<AlertItem, 'coords' | 'actionLabel'>,
  ) => {
    const id = `alert-${++alertIdRef.current}`;
    setAlerts(prev => [...prev.slice(-2), { id, type, title, message, timestamp: Date.now(), ...options }]);
  }, []);

  const dismissAlert = useCallback((id: string) => {
    setAlerts(prev => prev.filter(a => a.id !== id));
  }, []);

  const upsertSOSMarker = useCallback((marker: SOSMarker) => {
    setSosMarkers(prev => {
      const withoutDuplicate = prev.filter(s => s.id !== marker.id);
      return [...withoutDuplicate, marker].slice(-12);
    });
  }, []);

  const loadPersonalGroupRoute = useCallback(async (autoStart = false) => {
    if (!ride.endCoords) return null;

    const origin = currentPosition || ride.startCoords;
    if (!origin) return null;

    const waypoints = buildRouteWaypoints(ride.routeGeoJSON);
    const nextRoute = await fetchRoute(
      origin as [number, number],
      ride.endCoords as [number, number],
      waypoints
    );

    if (autoStart && nextRoute) {
      pendingAutoStartRef.current = true;
    }

    return nextRoute;
  }, [currentPosition, ride.startCoords, ride.endCoords, ride.routeGeoJSON, fetchRoute]);

  const handleNavigateToSOS = useCallback(async (marker: SOSMarker) => {
    const origin = currentPosition || displayPosition || ride.startCoords;
    if (!origin) {
      addAlert('system', 'Waiting for GPS', 'Locking your location before routing to SOS.');
      return;
    }

    setEmergencyTarget(marker);
    pendingAutoStartRef.current = true;
    const nextRoute = await fetchRoute(origin as [number, number], marker.coords);
    if (nextRoute) {
      flyToSOS(marker.coords[0], marker.coords[1]);
      addAlert('sos', 'Emergency Route Active', `Navigating to ${marker.userName}.`);
    }
  }, [currentPosition, displayPosition, ride.startCoords, fetchRoute, flyToSOS, addAlert]);

  const handleAlertPress = useCallback((alert: AlertItem) => {
    if (!alert.coords) return;
    const marker = sosMarkers.find(s => s.coords[0] === alert.coords?.[0] && s.coords[1] === alert.coords?.[1])
      ?? {
        id: `alert-${alert.id}`,
        userId: 'unknown',
        userName: alert.title.replace(' sent SOS', ''),
        coords: alert.coords,
        timestamp: alert.timestamp,
      };
    dismissAlert(alert.id);
    handleNavigateToSOS(marker);
  }, [sosMarkers, dismissAlert, handleNavigateToSOS]);

  useEffect(() => {
    if (!rideId) return;
    if (ride.startCoords && ride.endCoords && ride.routeGeoJSON) return;

    let cancelled = false;
    apiClient.get(`/rides/${rideId}`)
      .then(res => {
        const payload = res.data?.data;
        if (!cancelled && payload) {
          hydrateRideFromPayload(ride, payload);
        }
      })
      .catch(err => {
        console.warn('[MAP] Failed to hydrate ride details:', err.response?.data || err.message);
      });

    return () => { cancelled = true; };
  }, [rideId, ride.startCoords, ride.endCoords, ride.routeGeoJSON]);

  // ── STOMP WebSocket ───────────────────────────────────────────────────────
  const { publishPosition, publishSOS, publishHazard } = useRideSocket(rideId, {
    onRiderPosition: useCallback((msg: RiderPositionMessage) => {
      pingReceived();
      if (msg.userId === user?.id) return;
      onRiderUpdate(msg);
    }, [onRiderUpdate, pingReceived, user?.id]),

    onSafetyAlert: useCallback((alert: SafetyAlert) => {
      if (alert.type === 'SOS') {
        flyToSOS(alert.longitude, alert.latitude);
        addAlert('sos', `${alert.userName ?? 'Rider'} sent SOS`, 'Emergency — all riders notified');
      }
    }, [flyToSOS, addAlert]),

    onHazard: useCallback((hazard: Hazard) => {
      setHazards(prev => {
        if (prev.find(h => h.id === hazard.id)) return prev;
        return [...prev, hazard];
      });
      if (hazard.reporterId !== userId) {
        addAlert('system', 'Hazard Ahead', 'A rider marked a hazard on the route.');
      }
    }, [userId, addAlert]),
  });

  // Re-wire publishPosition to useLocation now that useRideSocket is initialized
  useEffect(() => {
    publishPosRef.current = publishPosition;
  }, [publishPosition]);

  const handleDropHazard = useCallback(() => {
    if (!currentPosition) return;
    const newHazard: Hazard = {
      id: `hazard-${Date.now()}-${userId}`,
      reporterId: userId,
      coords: currentPosition as [number, number],
      timestamp: Date.now(),
    };
    setHazards(prev => [...prev, newHazard]);
    publishHazard(newHazard);
    addAlert('system', 'Hazard Dropped', 'Warning broadcast to all riders.');
  }, [currentPosition, userId, publishHazard, addAlert]);

  // ── Lifecycle  (identical to original) ──────────────────────────────────
  useEffect(() => {
    const timer = setInterval(removeStaleRiders, STALE_CLEANUP_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [removeStaleRiders]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setHazards(prev => prev.filter(h => now - h.timestamp < 15 * 60 * 1000));
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => startTracking());
    return () => { task.cancel(); stopTracking(); };
  }, [startTracking, stopTracking]);

  useEffect(() => {
    if (!ride.endCoords) return;
    if (initialRouteFetched.current) return;

    // Wait for the rider's personal GPS lock, fallback to leader's start
    const origin = currentPosition || ride.startCoords;
    if (!origin) return;

    initialRouteFetched.current = true;

    // ── ROUTE SNAPPING (Waypoint Forcing) ──
    // If the leader generated a specific scenic route, we force the follower's
    // personal navigation engine to snap to that exact same path.
    let waypoints: [number, number][] = [];
    const savedRoute = ride.routeGeoJSON as any;
    if (savedRoute?.geometry?.coordinates) {
      const coords = savedRoute.geometry.coordinates as [number, number][];
      // Mapbox Directions API limits to 25 coordinates total.
      // We sample up to 20 waypoints evenly across the leader's route.
      if (coords.length > 20) {
        const step = Math.floor(coords.length / 21);
        for (let i = step; i < coords.length - step; i += step) {
          waypoints.push(coords[i]);
        }
        waypoints = waypoints.slice(0, 20); // strict limit
      } else if (coords.length > 2) {
        waypoints = coords.slice(1, -1);
      }
    }

    fetchRoute(
      origin as [number, number],
      ride.endCoords as [number, number],
      waypoints
    );
  }, [currentPosition, ride.startCoords, ride.endCoords, ride.routeGeoJSON, fetchRoute]);

  const handleOverview = useCallback(() => {
    // 1. Release tracking lock so Camera stops following
    setCameraMode('overview');
    setIsTrackingLocked(false);

    // 2. Collect all coords: current pos + riders + live route OR saved route
    const allCoords: [number, number][] = [];
    if (currentPosition) allCoords.push(currentPosition as [number, number]);

    featureCollection.features.forEach((f: any) => {
      const c = f.geometry?.coordinates;
      if (Array.isArray(c) && c.length >= 2) allCoords.push(c as [number, number]);
    });

    const activeRouteCoords = (route?.geometry.coordinates ??
      (ride.routeGeoJSON as any)?.geometry?.coordinates ?? []) as [number, number][];

    allCoords.push(...activeRouteCoords);

    // 3. Command the Camera hook
    enterOverviewMode(allCoords);
  }, [currentPosition, featureCollection, route, ride.routeGeoJSON, enterOverviewMode]);

  // ── Auto overview: show full route once when map opens with a route ───────
  useEffect(() => {
    if (initialOverviewDone.current) return;

    // Don't trigger the animation until the route is actually downloaded
    const hasRouteData = route || ride.routeGeoJSON;
    if (!hasRouteData) return;

    initialOverviewDone.current = true;

    // Give Mapbox 600ms to finish rendering the 3D surface, then trigger the overview
    const t = setTimeout(() => {
      handleOverview();
    }, 600);

    return () => clearTimeout(t);
  }, [route, ride.routeGeoJSON, handleOverview]);

  useEffect(() => {
    if (nav.isNavigating && !nav.isOffRoute) {
      setIsTrackingLocked(true);
    }
  }, [nav.isNavigating, nav.isOffRoute]);

  // ── Speed-Adaptive Zoom & Anticipatory Camera ────────────────────────────
  useEffect(() => {
    if (cameraMode === 'navigation' && isTrackingLocked) {
      const targetZoom = 
        mySpeedKmh < 30 ? 17 :
        mySpeedKmh < 80 ? 16 : 15;
      setCameraZoom(targetZoom);

      // Pitch up (30°) when approaching a maneuver (<150m) to see the turn clearly
      // Otherwise, standard 45° cockpit perspective
      const targetPitch = (nav.distanceToManeuver != null && nav.distanceToManeuver < 150) ? 30 : 45;
      setCameraPitch(targetPitch);
    }
  }, [mySpeedKmh, cameraMode, isTrackingLocked, nav.distanceToManeuver]);

  // ── Camera handlers  (identical to original) ─────────────────────────────
  // handleOverview was hoisted to line 1022
  const handleStartNavigation = useCallback(() => {
    nav.startNavigation();
    setCameraMode('navigation');
    setIsTrackingLocked(true);
  }, [nav]);

  const handleStopNavigation = useCallback(() => {
    nav.stopNavigation();
    setCameraMode('overview');
    const riderCoords = Array.from(featureCollection.features)
      .map(f => f.geometry.coordinates as [number, number]);
    const routeCoords = (route?.geometry.coordinates ?? []) as [number, number][];
    enterOverviewMode([...riderCoords, ...routeCoords]);
  }, [nav, featureCollection, route, enterOverviewMode]);

  const handleRecenter = useCallback(() => {
    setCameraMode('navigation');
    setIsTrackingLocked(true);
    // Always fly back to current position — declarative Camera
    // will also pick up followUserLocation=true on next render
    const center = currentPosition ?? DEFAULT_CENTER;
    cameraRef.current?.setCamera({
      centerCoordinate: center,
      animationMode: 'flyTo',
      animationDuration: 800,
      pitch: nav.isNavigating ? 45 : 0,
      zoomLevel: nav.isNavigating ? 17 : 15,
    });
  }, [cameraRef, currentPosition, nav.isNavigating]);

  const handleReroute = useCallback(async () => {
    if (!currentPosition || !ride.endCoords) return;
    
    // Fetch new route from current position to the destination
    await fetchRoute(
      currentPosition,
      ride.endCoords as [number, number]
    );
    
    // Force camera back to 3D cockpit
    setCameraMode('navigation');
    setIsTrackingLocked(true);
  }, [currentPosition, ride.endCoords, fetchRoute]);


  const handleZoomIn = useCallback(() => {
    setCameraMode('free');
    const nextZoom = Math.min(22, (Number.isFinite(cameraZoom) ? cameraZoom : 12) + 1);
    cameraRef.current?.zoomTo(nextZoom, 220);
    setCameraZoom(nextZoom);
  }, [cameraRef, cameraZoom]);

  const handleZoomOut = useCallback(() => {
    setCameraMode('free');
    const nextZoom = Math.max(3, (Number.isFinite(cameraZoom) ? cameraZoom : 12) - 1);
    cameraRef.current?.zoomTo(nextZoom, 220);
    setCameraZoom(nextZoom);
  }, [cameraRef, cameraZoom]);

  /**
   * Smart Toggle: flips between the full-route overview and the 3D cockpit.
   *  - In 'navigation' mode → fitBounds on the whole route (overview)
   *  - In 'overview'/'free' mode → re-engage 3D follow on current position
   */
  const toggleCameraView = useCallback(() => {
    if (cameraMode === 'navigation') {
      // ─ Switch to overview ──────────────────────────────────────────
      setCameraMode('overview');
      setIsTrackingLocked(false);

      const live = (route?.geometry.coordinates ?? []) as [number, number][];
      const saved = ride.routeGeoJSON as any;
      const savedCoords = (
        saved?.geometry?.coordinates ?? saved?.coordinates ?? []
      ) as [number, number][];
      const routeCoords = live.length > 0 ? live : savedCoords;

      // Anchor with start / end / current position so the full journey is visible
      const extras: [number, number][] = [];
      if (ride.startCoords) extras.push(ride.startCoords as [number, number]);
      if (ride.endCoords)   extras.push(ride.endCoords   as [number, number]);
      if (currentPosition)  extras.push(currentPosition);

      const full = [...routeCoords, ...extras];

      // Defer 120ms so the Camera component re-renders without followUserLocation
      setTimeout(() => enterOverviewMode(full), 120);

    } else {
      // ─ Switch back to 3D cockpit ───────────────────────────────────
      setCameraMode('navigation');
      setIsTrackingLocked(true);
      const center = currentPosition ?? DEFAULT_CENTER;
      cameraRef.current?.setCamera({
        centerCoordinate: center,
        animationMode:    'flyTo',
        animationDuration: 800,
        pitch:     nav.isNavigating ? 45 : 0,
        zoomLevel: nav.isNavigating ? 17 : 15,
      });
    }
  }, [cameraMode, route, ride, currentPosition, enterOverviewMode, cameraRef, nav.isNavigating]);

  const handleSOS = useCallback(() => {
    setIsSOS(true);
    // Use currentPosition instead of featureCollection (which filters out self)
    publishSOS(userId, currentPosition?.[1] || 0, currentPosition?.[0] || 0, userName);
    addAlert('sos', 'SOS Sent', 'All riders have been notified');
  }, [currentPosition, publishSOS, userId, addAlert, userName]);

  // ── Settings toggle dispatcher ────────────────────────────────────────────
  const handleSettingToggle = useCallback((key: string, val: boolean | number) => {
    switch (key) {
      case 'render3D': setRender3D(!!val); break;
      case 'aiScout': setAiScout(!!val); break;
      case 'liveRide': setLiveRide(!!val); break;
      case 'offRoute': setOffRoute(!!val); break;
      case 'zoomBtns': setZoomBtns(!!val); break;
      case 'traffic': setTraffic(!!val); break;
      case 'speedLimit': setSpeedLimit(val as number); break;
    }
  }, []);

  // ── Chat action dispatcher ────────────────────────────────────────────────
  const handleChatAction = useCallback((id: string) => {
    switch (id) {
      case 'sos':
        handleSOS();
        break;
      case 'hazard':
        handleDropHazard();
        break;
      case 'pitstop':
        addAlert('chat', 'Pit Stop Suggested', 'Riders notified — fuel/food ahead');
        break;
    }
  }, [handleSOS, addAlert]);

  const navBannerTop = IOS_TOP;
  const navBannerHeight = 138;
  const navHeaderBottom = navBannerTop + navBannerHeight;
  const navControlTop = navHeaderBottom + 12;
  const navSpeedLimitTop = navControlTop + 28;
  const navLayersTop = navSpeedLimitTop + 64;
  const isFollowingCamera = nav.isNavigating && cameraMode === 'navigation';
  const alertTopBase = nav.isNavigating
    ? navHeaderBottom + 10
    : (isIOS ? 62 : 42);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <View style={StyleSheet.absoluteFillObject}>

      {/* ════════════════════ MAPBOX MAP ════════════════════ */}
      <MapboxGL.MapView
        style={StyleSheet.absoluteFillObject}
        // Use the user-selected style; fall back to Dark to avoid green terrain
        styleURL={activeStyleUrl || MapboxGL.StyleURL.Dark}
        scaleBarEnabled={false}
        compassEnabled={true}
        compassViewPosition={3}
        logoEnabled={false}
        attributionEnabled={false}
        onCameraChanged={(e) => {
          if (Number.isFinite(e?.properties?.zoom)) {
            setCameraZoom(e.properties.zoom);
          }
          if (e.gestures?.isGestureActive && cameraMode === 'navigation') {
            setCameraMode('free');
          }
        }}
      >
        {/* ── CAMERA  (Declarative tracking lock) ── */}
        <MapboxGL.Camera
          ref={cameraRef}
          followUserLocation={cameraMode === 'navigation'}
          followUserMode={
            cameraMode === 'navigation'
              ? MapboxGL.UserTrackingMode.FollowWithCourse
              : undefined
          }
          followZoomLevel={cameraMode === 'navigation' ? 17 : undefined}
          followPitch={cameraMode === 'navigation' ? 60 : 0}
          padding={cameraMode === 'navigation' ? { paddingTop: 0, paddingRight: 0, paddingBottom: 300, paddingLeft: 0 } : { paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 }}
          animationMode="flyTo"
          animationDuration={1000}
          defaultSettings={{ centerCoordinate: initialCenter, zoomLevel: 14 }}
          onUserTrackingModeChange={(e) => {
            if (!e.nativeEvent.payload.followUserLocation && cameraMode === 'navigation') {
              setCameraMode('overview');
              setIsTrackingLocked(false);
            }
          }}
        />

        <MapboxGL.UserLocation
          visible={true}
          animated={true}
          renderMode={MapboxGL.UserLocationRenderMode.Native}
        />

        {/* ── 3D TERRAIN — now user-controlled (was always-on) ── */}
        {render3D && (
          <MapboxGL.RasterDemSource
            id="mapbox-dem"
            url="mapbox://mapbox.mapbox-terrain-dem-v1"
            tileSize={514}
          >
            <MapboxGL.Terrain sourceID="mapbox-dem" style={{ exaggeration: 1.6 }} />
          </MapboxGL.RasterDemSource>
        )}

        {/* ── SKY LAYER  (identical to original) ── */}
        {nav.isNavigating && (
          <MapboxGL.SkyLayer
            id="sky"
            style={{ skyType: 'atmosphere', skyAtmosphereSunIntensity: 15 } as any}
          />
        )}

        {/* ── 1. ROUTE LINE ── */}
        {route && (
          <MapboxGL.ShapeSource id="routeSource" shape={route.geometry}>
            {/* Completed portion — dark grey, thicker */}
            <MapboxGL.LineLayer
              id="routeCompleted"
              style={{ lineColor: '#374151', lineWidth: 8, lineCap: 'round', lineJoin: 'round' }}
            />
            {/* Remaining portion — vivid blue, thick */}
            <MapboxGL.LineLayer
              id="routeRemaining"
              style={{ lineColor: '#4A90E2', lineWidth: 8, lineCap: 'round', lineJoin: 'round' }}
              aboveLayerID="routeCompleted"
            />
          </MapboxGL.ShapeSource>
        )}

        {/* ── Fallback saved route (before live nav starts) ── */}
        {!route && ride.routeGeoJSON && (
          <MapboxGL.ShapeSource id="savedRouteSource" shape={ride.routeGeoJSON}>
            <MapboxGL.LineLayer
              id="savedRouteLine"
              style={{ lineColor: '#4A90E2', lineWidth: 8, lineCap: 'round', lineJoin: 'round' }}
            />
          </MapboxGL.ShapeSource>
        )}

        {/* ── Red destination pin at end coords ── */}
        {/* FIX: Replaced PointAnnotation (crash source) with ShapeSource+CircleLayer (native GPU) */}
        {ride.endCoords && (
          <MapboxGL.ShapeSource
            id="destinationPinSource"
            shape={{
              type: 'Feature',
              geometry: { type: 'Point', coordinates: ride.endCoords as [number, number] },
              properties: {},
            }}
          >
            <MapboxGL.CircleLayer
              id="destinationPinCircle"
              style={{
                circleRadius: 12,
                circleColor: '#EF4444',
                circleStrokeColor: '#FFFFFF',
                circleStrokeWidth: 3,
                circleOpacity: 0.95,
              }}
            />
            <MapboxGL.SymbolLayer
              id="destinationPinIcon"
              style={{
                textField: '📍',
                textSize: 14,
                textAllowOverlap: true,
                textIgnorePlacement: true,
                textAnchor: 'center',
              }}
            />
          </MapboxGL.ShapeSource>
        )}

        {/* ── 2. RIDERS GPU LAYER ── */}
        <RidersLayer
          featureCollection={featureCollection}
          onRiderPress={(uid) => console.debug('[MAP] Rider tapped:', uid)}
        />

        {/* ── HAZARDS LAYER (GPU-rendered, no PointAnnotation crash) ── */}
        {hazards.length > 0 && (
          <MapboxGL.ShapeSource
            id="hazardsSource"
            shape={hazardGeoJSON}
          >
            <MapboxGL.CircleLayer
              id="hazardDots"
              style={{
                circleRadius: 10,
                circleColor: '#FFD60A',
                circleStrokeColor: '#FFFFFF',
                circleStrokeWidth: 2,
                circleOpacity: 0.9,
              }}
            />
            <MapboxGL.SymbolLayer
              id="hazardIcons"
              style={{
                textField: '⚠️',
                textSize: 16,
                textAllowOverlap: true,
                textIgnorePlacement: true,
                textAnchor: 'center',
              }}
            />
          </MapboxGL.ShapeSource>
        )}

        {/* ── 3. SELF MARKER — removed.
         * SelfEmojiMarker used MapboxGL.PointAnnotation with RN View children,
         * which causes the same onDropViewInstance crash on Android Fabric.
         * MapboxGL.UserLocation (above) already shows the native blue puck.
         */}
      </MapboxGL.MapView>

      <NavigationDirectionBanner
        visible={nav.isNavigating}
        step={nav.currentStep}
        nextStep={route?.steps[nav.currentStepIndex + 1] ?? null}
        distanceMeters={nav.distanceToManeuver}
        T={T}
        topOffset={navBannerTop}
      />

      {/* ════════════ SOCKET HEALTH BANNER ════════════ */}
      {socketHealth !== 'connected' && (
        <View
          style={{
            position: 'absolute',
            bottom: 240,
            left: 16,
            right: 16,
            backgroundColor: socketHealth === 'disconnected' ? '#EF4444' : '#F59E0B',
            borderRadius: 12,
            paddingHorizontal: 16,
            paddingVertical: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            zIndex: 200,
            elevation: 12,
          }}
        >
          <Zap size={16} color="#FFFFFF" />
          <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
            {socketHealth === 'disconnected' ? '⚠️ Connection lost — reconnecting...' : '⚠️ Signal weak — updates may be delayed'}
          </Text>
        </View>
      )}

      {/* ════════════ ALERT BANNERS  (NEW) ════════════ */}
      {alerts.map((alert, idx) => (
        <View
          key={alert.id}
          style={{
            position: 'absolute',
            top: alertTopBase + idx * 74,
            left: 0, right: 0,
            zIndex: 90,
          }}
        >
          <AlertBanner alert={alert} T={T} onDismiss={dismissAlert} />
        </View>
      ))}

      {/* ════════════ SEARCH BAR  (NEW) ════════════ */}
      {!nav.isNavigating && isLeader ? (
        <View
          style={[mapUI.searchBar, { backgroundColor: T.surfaceDark }]}
          pointerEvents="box-none"
        >
          <MapPin size={18} color={T.textTertiary} />
          <Text style={[mapUI.searchText, { color: T.textTertiary }]}>Where to?</Text>
          <View style={[mapUI.addStopPill, { backgroundColor: T.surfaceElevated }]}>
            <Text style={{ color: T.textSecondary, fontSize: 11, fontWeight: '600' }}>+ Add Stop</Text>
          </View>
        </View>
      ) : !nav.isNavigating ? (
        <View style={[mapUI.memberBanner, { backgroundColor: T.surfaceDark, borderColor: T.border }]} pointerEvents="box-none">
          <View style={mapUI.memberBannerCopy}>
            <View style={mapUI.memberBadgeRow}>
              <Users size={16} color={T.brand} />
              <Text style={[mapUI.memberTitle, { color: T.textPrimary }]} numberOfLines={1}>
                {currentRide?.name || 'Joined ride'}
              </Text>
            </View>
            <Text style={[mapUI.memberSubtitle, { color: T.textSecondary }]} numberOfLines={1}>
              {rideBadge}
            </Text>
          </View>
          <TouchableOpacity
            style={[mapUI.memberQuickBtn, { backgroundColor: T.surfaceElevated }]}
            onPress={() => setShowGroup(true)}
            activeOpacity={0.8}
          >
            <Users size={14} color={T.textPrimary} />
            <Text style={[mapUI.memberQuickText, { color: T.textPrimary }]}>Group</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* ══ LEFT COLUMN: Speed Limit (top) → Layers/Settings below ══ */}

      {/* Speed Limit pill — left:12, top = IOS_TOP+66 */}
      <TouchableOpacity
        style={[
          mapUI.speedLimitBtn,
          {
            backgroundColor: T.surfaceGlass,
            borderColor: T.border,
            top: nav.isNavigating ? navSpeedLimitTop : undefined,
          }
        ]}
        onPress={() => setShowSettings(true)}
        activeOpacity={0.8}
        hitSlop={8}
      >
        <Gauge size={16} color={T.brand} />
        <View style={mapUI.speedLimitCopy}>
          <Text style={[mapUI.speedLimitValue, { color: T.textPrimary }]}>
            {speedLimit}
          </Text>
          <Text style={[mapUI.speedLimitUnit, { color: T.textSecondary }]}>LIMIT</Text>
        </View>
      </TouchableOpacity>

      {/* Display Settings (Layers) button — below speed limit */}
      <TouchableOpacity
        style={[
          mapUI.layersBtn,
          { backgroundColor: T.surfaceGlass, borderColor: T.border },
          nav.isNavigating ? { top: navSpeedLimitTop + 56 } : null,
        ]}
        onPress={() => setShowSettings(true)}
        activeOpacity={0.8}
        hitSlop={8}
      >
        <Layers size={20} color={T.textPrimary} />
      </TouchableOpacity>

      {/* ════════════════════════════════════════════════════
           RIGHT ACTION BAR — two buttons only:
             ▲ Overview (dark)  — fitBounds to show whole route
             ▼ Recenter (orange) — lock 3D follow back on rider
          ════════════════════════════════════════════════════ */}
      <View style={[mapUI.rightActionBar, { bottom: rideState === 'active' ? 220 : 280 }]}>

        {/* Group members button */}
        <TouchableOpacity
          style={[mapUI.actionButton, { backgroundColor: T.surfaceGlass }]}
          onPress={() => setIsLeaderboardVisible(true)}
        >
          <Users size={20} color={T.textPrimary} />
        </TouchableOpacity>

        {/* SMART TOGGLE — Overview ⇄ Recenter 3D */}
        {/* Dark/grey when in navigation (tap to see route) */}
        {/* Orange when in overview/free (tap to re-centre on rider) */}
        <TouchableOpacity
          style={[
            mapUI.actionButton,
            { backgroundColor: cameraMode === 'navigation' ? '#2D3748' : '#F97316' },
          ]}
          onPress={toggleCameraView}
        >
          {cameraMode === 'navigation' ? (
            <Maximize2 size={22} color="#FFFFFF" />
          ) : (
            <LocateFixed size={22} color="#FFFFFF" />
          )}
        </TouchableOpacity>

      </View>

      {/* ════════════ HAZARD PING BUTTON ════════════ */}
      <TouchableOpacity
        style={[
          mapUI.actionButton,
          { position: 'absolute', left: 16, bottom: 220, backgroundColor: '#F59E0B' }
        ]}
        onPress={handleDropHazard}
        activeOpacity={0.8}
      >
        <AlertTriangle size={24} color="#FFFFFF" />
      </TouchableOpacity>

      {/* ════════════ NAVIGATION HUD  (4 new props added) ════════════ */}
      <NavigationHUD
        isNavigating={nav.isNavigating}
        rideState={rideState}
        currentStep={nav.currentStep ?? undefined}
        distanceToManeuver={nav.distanceToManeuver}
        etaSeconds={nav.etaSeconds}
        routeDistanceMetres={route?.distanceMetres ?? 0}
        routeDurationSeconds={route?.durationSeconds ?? 0}
        currentSpeedKmh={mySpeedKmh}
        isOffRoute={nav.isOffRoute}
        cameraMode={cameraMode}
        onStartNav={handleStartNavigation}
        onStopNav={handleStopNavigation}
        onRecenter={handleRecenter}
        onReroute={handleReroute}
        onOverview={handleOverview}
        onTogglePause={togglePauseState}
        speedLimit={speedLimit}
        isLeader={isLeader}
        canStartNavigation={hasNavigationRoute}
        theme={T}
        onOpenGroup={() => setShowGroup(true)}
        onOpenChat={() => setShowChat(true)}
        onTriggerSOS={handleSOS}
        onAddAlert={addAlert}
      />

      {/* ════════════ OVERLAYS ════════════ */}
      <ChatSpeedDial
        visible={showChat}
        T={T}
        onClose={() => setShowChat(false)}
        onAction={handleChatAction}
      />

      <PackLeaderboardSheet
        isVisible={isLeaderboardVisible}
        onClose={() => setIsLeaderboardVisible(false)}
        riders={featureCollection.features.map(f => ({
          id: f.properties?.userId as string,
          name: f.properties?.userName as string,
          state: f.properties?.speedKmh === 0 ? 'STALE' : 'ONLINE',
          latitude: (f.geometry.coordinates as [number, number])[1],
          longitude: (f.geometry.coordinates as [number, number])[0],
          speedKmh: f.properties?.speedKmh as number,
        }))}
        localRiderLocation={currentPosition ? { longitude: currentPosition[0], latitude: currentPosition[1] } : null}
        T={T}
      />

      <GroupMatrixSheet
        visible={showGroup}
        T={T}
        features={featureCollection.features}
        currentUserId={userId}
        onClose={() => setShowGroup(false)}
        onPingRider={(uid) => {
          setShowGroup(false);
          addAlert('system', 'Pinging Rider', 'Trying to establish voice connection...');
        }}
      />

      <MapSettingsSheet
        visible={showSettings}
        T={T}
        activeStyleId={activeStyleId}
        render3D={render3D}
        aiScout={aiScout}
        liveRide={liveRide}
        offRoute={offRoute}
        zoomBtns={zoomBtns}
        traffic={traffic}
        speedLimit={speedLimit}
        onClose={() => setShowSettings(false)}
        onStyleChange={(id, url) => {
          setActiveStyleId(id);
          setActiveStyleUrl(url as MapboxGL.StyleURL);
        }}
        onToggle={handleSettingToggle}
        onExit={() => {
          // Cleanup ride state if needed
          ride.setCurrentRide(null);
          navigation.replace('Home');
        }}
      />

    </View>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MAP UI STYLES
// ═════════════════════════════════════════════════════════════════════════════
// Removed duplicate IOS_TOP declaration

const mapUI = StyleSheet.create({
  searchBar: {
    position: 'absolute',
    top: IOS_TOP,
    left: 12, right: 12,
    borderRadius: 16,
    padding: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
    zIndex: 50,
  },
  searchText: { fontSize: 15, fontWeight: '500', flex: 1 },
  addStopPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  memberBanner: {
    position: 'absolute',
    top: IOS_TOP,
    left: 12,
    right: 12,
    minHeight: 60,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
    zIndex: 50,
  },
  memberBannerCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  memberBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  memberTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  memberSubtitle: {
    fontSize: 12,
    fontWeight: '500',
  },
  memberQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  memberQuickText: {
    fontSize: 12,
    fontWeight: '700',
  },

  // Speed limit on top, layers/settings directly below
  speedLimitBtn: {
    position: 'absolute',
    top: IOS_TOP + 66,   // top of left column
    left: 12,
    minWidth: 88,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }, elevation: 6, zIndex: 50,
  },
  speedLimitBtnNav: {
    left: 12,
    minWidth: 82,
  },
  speedLimitCopy: {
    alignItems: 'flex-start',
  },
  speedLimitValue: {
    fontSize: 15,
    fontWeight: '900',
    lineHeight: 16,
  },
  speedLimitUnit: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 10,
  },
  layersBtn: {
    position: 'absolute',
    top: IOS_TOP + 122,   // directly below speed limit (66+48+8gap)
    left: 12,
    width: 48, height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }, elevation: 6, zIndex: 50,
  },
  groupBtn: {
    position: 'absolute',
    top: IOS_TOP + 66,
    right: 12,
    width: 48, height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }, elevation: 6, zIndex: 50,
  },
  groupBtnNav: {
    top: IOS_TOP + 204,
    right: 12,
  },
  rightActionBar: {
    position: 'absolute',
    right: 16,
    bottom: 260,          // raised above HUD + extra breathing room
    flexDirection: 'column',
    alignItems: 'center',
    gap: 12,
    zIndex: 50,
  },
  actionButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  hazardMarkerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
  },
  hazardMarkerCore: {
    width: 32,
    height: 32,
    backgroundColor: '#1E1E1E', // Sleek dark theme
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FF3B30', // Professional alert red
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 5,
  },
  hazardIcon: {
    fontSize: 14, // Keep it subtle and clean
  },
});
