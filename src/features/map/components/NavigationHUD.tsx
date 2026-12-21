/**
 * NavigationHUD.tsx — RideSync v3 PREMIUM
 *
 * Unified Bottom Dock Design:
 *   ┌─────────────────────────────────────────────────────────────────────┐
 *   │  Glassmorphism panel — single bottom element replacing the chaos    │
 *   │  of three competing bars (HUD + action bar + tab bar)              │
 *   │                                                                     │
 *   │  States:                                                            │
 *   │    • IDLE      — Route preview, leader tools, group chat, speed     │
 *   │    • NAVIGATING — Top maneuver banner + ETA + speed gauge           │
 *   │    • OFF_ROUTE — Warning banner + recenter CTA                      │
 *   │                                                                     │
 *   │  Features:                                                          │
 *   │    — Circular speed gauge with speed limit ring                     │
 *   │    — Top maneuver banner with turn icon                             │
 *   │    — ETA + Distance + Remaining Time                                │
 *   │    — Glassmorphism backdrop blur                                    │
 *   │    — Brand orange glow on active nav                                │
 *   │    — Animated transitions between states                            │
 *   └─────────────────────────────────────────────────────────────────────┘
 */

import React, { useEffect, useRef, useMemo, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Animated,
  Easing,
  Platform,
  Dimensions,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  Navigation as NavIcon,
  MapPin,
  Clock,
  AlertTriangle,
  RotateCcw,
  Flag,
  ChevronRight,
  ChevronLeft,
  CornerUpRight,
  CornerUpLeft,
  ArrowUp,
  ArrowDown,
  GitMerge,
  UtensilsCrossed,
  Fuel,
  ParkingCircle,
  X,
  Play,
  Square,
  Route,
  CircleDot,
  Radio,
  Zap,
  ShieldAlert,
  Gauge,
  LocateFixed,
  RefreshCcw,
  MessageCircle,
  Users,
  Siren,
  Pause,
} from 'lucide-react-native';

import type { NavStep } from '../hooks/useRoute';
import type { CameraMode } from '../hooks/useNavigationCamera';
import type { Theme } from '../screens/MapScreen';

const { width: SCREEN_W } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';
const IOS_BOT = isIOS ? 34 : 0;

// ── Maneuver → Icon + Label mapping ──────────────────────────────────────────
const MANEUVER_MAP: Record<string, { icon: any; label: string }> = {
  'uturn': { icon: RotateCcw, label: 'Make U-turn' },
  'sharp right': { icon: CornerUpRight, label: 'Sharp right' },
  'right': { icon: ChevronRight, label: 'Turn right' },
  'slight right': { icon: ChevronRight, label: 'Slight right' },
  'straight': { icon: ArrowUp, label: 'Continue straight' },
  'slight left': { icon: ChevronLeft, label: 'Slight left' },
  'left': { icon: ChevronLeft, label: 'Turn left' },
  'sharp left': { icon: CornerUpLeft, label: 'Sharp left' },
  'merge': { icon: GitMerge, label: 'Merge' },
  'roundabout': { icon: RefreshCcw, label: 'Roundabout' },
  'roundabout_left': { icon: RefreshCcw, label: 'Roundabout' },
  'roundabout_right': { icon: RefreshCcw, label: 'Roundabout' },
  'exit roundabout': { icon: RefreshCcw, label: 'Exit roundabout' },
  'arrive': { icon: MapPin, label: 'You have arrived' },
  'arrive_left': { icon: MapPin, label: 'Arrive (on left)' },
  'arrive_right': { icon: MapPin, label: 'Arrive (on right)' },
  'depart': { icon: Flag, label: 'Head out' },
  'fork': { icon: GitMerge, label: 'Keep direction' },
  'ramp': { icon: ChevronRight, label: 'Take ramp' },
  'exit': { icon: ChevronRight, label: 'Take exit' },
  'notification|straight': { icon: ArrowUp, label: 'Continue' },
  'notification|sharp right': { icon: CornerUpRight, label: 'Sharp right' },
  'notification|right': { icon: ChevronRight, label: 'Bear right' },
  'notification|slight right': { icon: ChevronRight, label: 'Bear right' },
  'notification|slight left': { icon: ChevronLeft, label: 'Bear left' },
  'notification|left': { icon: ChevronLeft, label: 'Bear left' },
  'notification|sharp left': { icon: CornerUpLeft, label: 'Sharp left' },
};

function getManeuverInfo(step?: NavStep) {
  if (!step?.maneuverType) return { icon: NavIcon, label: 'Continue' };
  const key = step.maneuverModifier
    ? `${step.maneuverType}|${step.maneuverModifier}`
    : step.maneuverType;
  return MANEUVER_MAP[key] || MANEUVER_MAP[step.maneuverType] || { icon: NavIcon, label: 'Continue' };
}

function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters)} m`;
}

function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const min = Math.round((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${min}m`;
  return `${min} min`;
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const total = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatRouteDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0.0';
  return (meters / 1000).toFixed(1);
}

// ═══════════════════════════════════════════════════════════════════════════════
// SPEED GAUGE — Circular SVG Indicator
// ═══════════════════════════════════════════════════════════════════════════════

interface SpeedGaugeProps {
  speed: number;       // current speed km/h
  limit: number;       // speed limit km/h
  size?: number;
  T: Theme;
}

function SpeedGauge({ speed, limit, size = 72, T }: SpeedGaugeProps) {
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const percentage = Math.min(speed / limit, 1.35);
  const strokeDashoffset = circumference - Math.min(percentage, 1) * circumference;

  const isOverLimit = speed > limit;
  const ringColor = isOverLimit ? T.danger : T.brand;
  const glowColor = isOverLimit ? 'rgba(255,69,58,0.3)' : T.brandGlow;

  return (
    <View style={[gaugeStyles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} style={gaugeStyles.svg}>
        {/* Background ring */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={T.surfaceSub}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Speed ring */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ringColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {/* Glow effect behind */}
      <View style={[gaugeStyles.glow, { backgroundColor: glowColor, width: size - 16, height: size - 16 }]} />
      {/* Center text */}
      <View style={gaugeStyles.center}>
        <Text style={[gaugeStyles.speedText, { color: T.textPrimary }]}>
          {speed > 0 ? Math.round(speed) : '--'}
        </Text>
        <Text style={[gaugeStyles.unitText, { color: T.textTertiary }]}>km/h</Text>
      </View>
      {/* Overlimit indicator */}
      {isOverLimit && (
        <View style={[gaugeStyles.overlimitBadge, { backgroundColor: T.danger }]}>
          <Zap size={8} color="#FFFFFF" />
        </View>
      )}
    </View>
  );
}

const gaugeStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  svg: {
    position: 'absolute',
  },
  glow: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.4,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedText: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  unitText: {
    fontSize: 8,
    fontWeight: '600',
    marginTop: -2,
  },
  overlimitBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF453A',
    shadowOpacity: 0.5,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 4,
  },
});

// ═══════════════════════════════════════════════════════════════════════════════
// MANEUVER BAR — Turn Instruction Display
// ═══════════════════════════════════════════════════════════════════════════════

interface ManeuverBarProps {
  step: NavStep;
  distanceMeters: number;
  T: Theme;
}

function ManeuverBar({ step, distanceMeters, T }: ManeuverBarProps) {
  const maneuver = getManeuverInfo(step);
  const Icon = maneuver.icon;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    slideAnim.setValue(20);
    fadeAnim.setValue(0);
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 0, duration: 300, useNativeDriver: true, easing: Easing.out(Easing.quad) }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
  }, [step.maneuverType, step.maneuverModifier]);

  return (
    <Animated.View style={[maneuverStyles.container, {
      backgroundColor: T.surfaceGlass,
      borderColor: T.border,
      transform: [{ translateY: slideAnim }],
      opacity: fadeAnim,
    }]}>
      {/* Turn icon circle */}
      <View style={[maneuverStyles.iconCircle, { backgroundColor: T.brandSoft }]}>
        <Icon size={24} color={T.brand} />
      </View>

      {/* Text block */}
      <View style={maneuverStyles.textBlock}>
        <Text style={[maneuverStyles.distance, { color: T.brand }]}>
          {formatDistance(distanceMeters)}
        </Text>
        <Text style={[maneuverStyles.instruction, { color: T.textPrimary }]} numberOfLines={1}>
          {step.instruction}
        </Text>
      </View>

      {/* Next indicator */}
      <View style={[maneuverStyles.nextChevron, { backgroundColor: T.surfaceSub }]}>
        <ChevronRight size={16} color={T.textTertiary} />
      </View>
    </Animated.View>
  );
}

const maneuverStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginHorizontal: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textBlock: {
    flex: 1,
  },
  distance: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  instruction: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
    opacity: 0.85,
  },
  nextChevron: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

// ═══════════════════════════════════════════════════════════════════════════════
// OFF-ROUTE WARNING
// ═══════════════════════════════════════════════════════════════════════════════

function OffRouteWarning({ onReroute, T }: { onReroute(): void; T: Theme }) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.05, duration: 800, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  return (
    <Animated.View style={[warningStyles.container, {
      backgroundColor: 'rgba(255,69,58,0.15)',
      borderColor: 'rgba(255,69,58,0.4)',
      transform: [{ scale: pulseAnim }],
    }]}>
      <ShieldAlert size={18} color={T.danger} />
      <Text style={[warningStyles.text, { color: T.danger }]}>Off Route</Text>
      <TouchableOpacity onPress={onReroute} style={[warningStyles.btn, { backgroundColor: T.danger }]}>
        <RotateCcw size={14} color="#FFFFFF" />
        <Text style={warningStyles.btnText}>Reroute</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const warningStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 12,
    marginBottom: 10,
    gap: 8,
  },
  text: {
    fontSize: 14,
    fontWeight: '700',
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 8,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN NAVIGATION HUD
// ═══════════════════════════════════════════════════════════════════════════════

interface NavigationHUDProps {
  isNavigating: boolean;
  rideState: 'active' | 'paused';
  currentStep?: NavStep;
  distanceToManeuver: number;
  etaSeconds: number;
  routeDistanceMetres: number;
  routeDurationSeconds: number;
  currentSpeedKmh: number;
  speedLimit: number;
  isOffRoute: boolean;
  cameraMode: CameraMode;
  isLeader: boolean;
  canStartNavigation: boolean;
  theme: Theme;
  onStartNav(): void;
  onStopNav(): void;
  onRecenter(): void;
  onReroute(): void;
  onOverview(): void;
  onTogglePause(): void;
  onOpenGroup(): void;
  onOpenChat(): void;
  onTriggerSOS(): void;
  onAddAlert(type: 'speed' | 'hazard' | 'sos' | 'chat' | 'system', title: string, message: string): void;
}

export function NavigationHUD(props: NavigationHUDProps) {
  const {
    isNavigating, currentStep, distanceToManeuver, etaSeconds,
    routeDistanceMetres, routeDurationSeconds, currentSpeedKmh, speedLimit,
    isOffRoute, cameraMode, isLeader, canStartNavigation, theme: T, rideState,
    onStartNav, onStopNav, onRecenter, onReroute, onOverview, onTogglePause, onOpenGroup, onOpenChat, onTriggerSOS, onAddAlert,
  } = props;

  const dockAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  // Fire speed alert (throttled)
  const isSpeeding = currentSpeedKmh > speedLimit;
  useEffect(() => {
    if (isSpeeding && isNavigating) {
      onAddAlert('speed', 'Speed Warning', `You are exceeding the ${speedLimit}km/h group limit.`);
    }
  }, [isSpeeding, isNavigating]);

  // ── RIDE TIMER ──
  const [rideTimer, setRideTimer] = useState(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isNavigating && rideState === 'active') {
      interval = setInterval(() => {
        setRideTimer(prev => prev + 1);
      }, 1000);
    } else if (!isNavigating) {
      setRideTimer(0);
    }
    return () => clearInterval(interval);
  }, [isNavigating, rideState]);

  useEffect(() => {
    Animated.spring(dockAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 100,
      friction: 12,
    }).start();
  }, [isNavigating, dockAnim]);

  // Pulse glow when navigating
  useEffect(() => {
    if (isNavigating) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
          Animated.timing(glowAnim, { toValue: 0.4, duration: 1500, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      glowAnim.setValue(0);
    }
  }, [isNavigating, glowAnim]);

  return (
    <Animated.View style={[hudStyles.container, {
      transform: [{ translateY: dockAnim.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }],
      opacity: dockAnim,
      zIndex: 60,
    }]}>
      {/* Ambient glow behind dock when navigating */}
      {isNavigating && (
        <Animated.View style={[hudStyles.ambientGlow, {
          opacity: glowAnim,
          shadowColor: T.brand,
          shadowOpacity: 0.3,
          shadowRadius: 30,
        }]} />
      )}

      {/* Glassmorphism Dock */}
      <View style={[hudStyles.dock, {
        backgroundColor: T.surfaceSheet,
        borderColor: T.border,
      }]}>
        {/* Top accent line when navigating */}
        {isNavigating && (
          <View style={[hudStyles.accentLine, { backgroundColor: T.brand }]} />
        )}

        {/* ── OFF-ROUTE WARNING ── */}
        {isOffRoute && isNavigating && (
          <OffRouteWarning onReroute={onReroute} T={T} />
        )}

        {/* ── STATS STRIP ── */}
        <View style={hudStyles.statsRow}>
          <View style={hudStyles.statCell}>
            <Text style={[hudStyles.statLabel, { color: T.textTertiary }]}>Speed</Text>
            <Text style={[hudStyles.statValue, { color: T.textPrimary }]}>
              {currentSpeedKmh > 0 ? Math.round(currentSpeedKmh) : '--'}
            </Text>
            <Text style={[hudStyles.statUnit, { color: T.textSecondary }]}>km/h</Text>
          </View>

          <View style={[hudStyles.statCell, hudStyles.statCellMiddle]}>
            <Text style={[hudStyles.statLabel, { color: T.textTertiary }]}>Distance</Text>
            <Text style={[hudStyles.statValue, { color: T.textPrimary }]}>
              {formatRouteDistance(routeDistanceMetres)}
            </Text>
            <Text style={[hudStyles.statUnit, { color: T.textSecondary }]}>km</Text>
          </View>

          <View style={hudStyles.statCell}>
            <Text style={[hudStyles.statLabel, { color: T.textTertiary }]}>Time</Text>
            <Text style={[hudStyles.statValue, { color: T.textPrimary }]}>
              {formatClock(isNavigating ? rideTimer : routeDurationSeconds)}
            </Text>
            <Text style={[hudStyles.statUnit, { color: T.textSecondary }]}>
              {isNavigating ? 'Elapsed' : 'Route'}
            </Text>
          </View>
        </View>

        {/* ── ACTION BAR ── */}
        <View style={hudStyles.actionRow}>
          {isNavigating && rideState === 'paused' ? (
            <>
              {/* Paused State: Resume and Finish */}
              <TouchableOpacity
                style={[hudStyles.sideAction, { flex: 1, backgroundColor: '#22C55E' }]}
                onPress={onTogglePause}
                activeOpacity={0.85}
              >
                <Play size={20} color="#FFFFFF" fill="#FFFFFF" />
                <Text style={[hudStyles.sideActionText, { color: '#FFFFFF' }]}>Resume</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[hudStyles.sideAction, { flex: 1, backgroundColor: '#EF4444' }]}
                onPress={onStopNav}
                activeOpacity={0.85}
              >
                <Square size={20} color="#FFFFFF" fill="#FFFFFF" />
                <Text style={[hudStyles.sideActionText, { color: '#FFFFFF' }]}>Finish</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {/* Active / Default State */}
              <TouchableOpacity
                style={[hudStyles.sideAction, { backgroundColor: T.surfaceSub }]}
                onPress={onOpenChat}
                activeOpacity={0.85}
              >
                <MessageCircle size={20} color={T.textPrimary} />
                <Text style={[hudStyles.sideActionText, { color: T.textPrimary }]}>Chat</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  hudStyles.primaryAction,
                  { backgroundColor: isNavigating ? '#F97316' : (canStartNavigation || isLeader ? T.brand : T.surfaceSub) },
                ]}
                onPress={
                  isNavigating
                    ? onTogglePause
                    : canStartNavigation
                      ? onStartNav
                      : isLeader
                        ? onOverview
                        : onOpenGroup
                }
                activeOpacity={0.88}
              >
                {isNavigating ? (
                  <Pause size={22} color="#FFFFFF" fill="#FFFFFF" />
                ) : isLeader ? (
                  canStartNavigation ? (
                    <Play size={24} color="#FFFFFF" fill="#FFFFFF" />
                  ) : (
                    <Route size={24} color={T.textSecondary} />
                  )
                ) : canStartNavigation ? (
                  <Route size={24} color="#FFFFFF" />
                ) : (
                  <Users size={24} color={T.textSecondary} />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[hudStyles.sideAction, { backgroundColor: 'rgba(255,69,58,0.12)', borderColor: 'rgba(255,69,58,0.25)' }]}
                onPress={onTriggerSOS}
                activeOpacity={0.85}
              >
                <Siren size={20} color={T.danger} />
                <Text style={[hudStyles.sideActionText, { color: T.danger }]}>SOS</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {/* Bottom safe area */}
      <View style={{ height: IOS_BOT }} />
    </Animated.View>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const hudStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  ambientGlow: {
    position: 'absolute',
    bottom: -20,
    left: SCREEN_W * 0.1,
    right: SCREEN_W * 0.1,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  dock: {
    marginHorizontal: 8,
    marginBottom: 6,
    borderRadius: 20,
    borderWidth: 1,
    paddingTop: 14,
    paddingBottom: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  accentLine: {
    position: 'absolute',
    top: 0,
    left: '35%',
    right: '35%',
    height: 3,
    borderRadius: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 14,
    paddingTop: 4,
    gap: 10,
  },
  statCell: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  statCellMiddle: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 32,
    letterSpacing: -1,
  },
  statUnit: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 12,
    gap: 10,
  },
  sideAction: {
    flex: 1,
    minHeight: 64,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  sideActionText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  primaryAction: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#F97316',
    shadowOpacity: 0.5,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 5 },
    elevation: 10,
  },
});
