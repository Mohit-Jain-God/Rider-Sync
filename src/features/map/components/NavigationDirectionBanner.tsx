import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Navigation as NavIcon,
  MapPin,
  ChevronRight,
  ChevronLeft,
  CornerUpRight,
  CornerUpLeft,
  ArrowUp,
  GitMerge,
  RefreshCcw,
  RotateCcw,
  Flag,
} from 'lucide-react-native';
import type { NavStep } from '../hooks/useRoute';
import type { Theme } from '../screens/MapScreen';

const MANEUVER_MAP: Record<string, { icon: any; label: string }> = {
  uturn: { icon: RotateCcw, label: 'Make U-turn' },
  'turn|uturn': { icon: RotateCcw, label: 'Make U-turn' },
  'sharp right': { icon: CornerUpRight, label: 'Sharp right' },
  right: { icon: ChevronRight, label: 'Turn right' },
  'slight right': { icon: ChevronRight, label: 'Slight right' },
  straight: { icon: ArrowUp, label: 'Continue straight' },
  'slight left': { icon: ChevronLeft, label: 'Slight left' },
  left: { icon: ChevronLeft, label: 'Turn left' },
  'sharp left': { icon: CornerUpLeft, label: 'Sharp left' },
  'turn|right': { icon: ChevronRight, label: 'Turn right' },
  'turn|slight right': { icon: ChevronRight, label: 'Slight right' },
  'turn|slight left': { icon: ChevronLeft, label: 'Slight left' },
  'turn|left': { icon: ChevronLeft, label: 'Turn left' },
  'turn|sharp right': { icon: CornerUpRight, label: 'Sharp right' },
  'turn|sharp left': { icon: CornerUpLeft, label: 'Sharp left' },
  merge: { icon: GitMerge, label: 'Merge' },
  'merge|left': { icon: GitMerge, label: 'Merge left' },
  'merge|right': { icon: GitMerge, label: 'Merge right' },
  'fork|left': { icon: GitMerge, label: 'Keep left' },
  'fork|right': { icon: GitMerge, label: 'Keep right' },
  roundabout: { icon: RefreshCcw, label: 'Roundabout' },
  roundabout_left: { icon: RefreshCcw, label: 'Roundabout' },
  roundabout_right: { icon: RefreshCcw, label: 'Roundabout' },
  'exit roundabout': { icon: RefreshCcw, label: 'Exit roundabout' },
  'roundabout|left': { icon: RefreshCcw, label: 'Roundabout' },
  'roundabout|right': { icon: RefreshCcw, label: 'Roundabout' },
  arrive: { icon: MapPin, label: 'You have arrived' },
  arrive_left: { icon: MapPin, label: 'Arrive (on left)' },
  arrive_right: { icon: MapPin, label: 'Arrive (on right)' },
  depart: { icon: Flag, label: 'Head out' },
  fork: { icon: GitMerge, label: 'Keep direction' },
  ramp: { icon: ChevronRight, label: 'Take ramp' },
  exit: { icon: ChevronRight, label: 'Take exit' },
  'ramp|left': { icon: ChevronLeft, label: 'Take ramp left' },
  'ramp|right': { icon: ChevronRight, label: 'Take ramp right' },
  'exit|left': { icon: ChevronLeft, label: 'Take exit left' },
  'exit|right': { icon: ChevronRight, label: 'Take exit right' },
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

interface Props {
  visible: boolean;
  step?: NavStep | null;
  nextStep?: NavStep | null;
  distanceMeters: number;
  T: Theme;
  topOffset: number;
}

export function NavigationDirectionBanner({
  visible,
  step,
  nextStep,
  distanceMeters,
  topOffset,
}: Props) {
  const slideAnim = useRef(new Animated.Value(-18)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    slideAnim.setValue(-18);
    fadeAnim.setValue(0);
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
        easing: Easing.out(Easing.cubic),
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible, step?.maneuverType, step?.maneuverModifier, slideAnim, fadeAnim]);

  if (!visible) return null;

  const maneuver = getManeuverInfo(step ?? undefined);
  const Icon = maneuver.icon;
  const nextManeuver = getManeuverInfo(nextStep ?? undefined);
  const NextIcon = nextManeuver.icon;
  const hasNextStep = Boolean(nextStep?.instruction);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.container,
        {
          top: topOffset,
          transform: [{ translateY: slideAnim }],
          opacity: fadeAnim,
        },
      ]}
    >
      <View style={styles.mainCard}>
        <View style={styles.primaryRow}>
          <View style={styles.iconBlock}>
            <Icon size={56} color="#FFFFFF" strokeWidth={2.4} />
          </View>

          <View style={styles.textBlock}>
            <Text style={styles.distance} numberOfLines={1}>
              {step ? formatDistance(distanceMeters) : 'Calculating route...'}
            </Text>
            <Text style={styles.instruction} numberOfLines={2}>
              {step?.instruction ?? 'Hold tight while the route loads.'}
            </Text>
            <Text style={styles.maneuver} numberOfLines={1}>
              {step ? maneuver.label : 'Hold tight'}
            </Text>
          </View>

          <View style={styles.trailingBadge}>
            <NavIcon size={20} color="#1D4ED8" />
          </View>
        </View>

        <View style={styles.bottomStrip}>
          <View style={styles.bottomStripCopy}>
            <Text style={styles.thenLabel}>
              {hasNextStep ? 'Then' : 'Stay on route'}
            </Text>
            <Text style={styles.nextInstruction} numberOfLines={1}>
              {hasNextStep ? nextStep?.instruction : 'Continue on the highlighted route'}
            </Text>
          </View>

          {hasNextStep && (
            <View style={styles.nextIconWrap}>
              <NextIcon size={18} color="rgba(255,255,255,0.92)" strokeWidth={2.1} />
            </View>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 12,
    right: 12,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    elevation: 18,
    zIndex: 85,
  },
  mainCard: {
    overflow: 'hidden',
    borderRadius: 20,
    backgroundColor: '#0B7A5A',
  },
  primaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
  },
  iconBlock: {
    width: 72,
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textBlock: {
    flex: 1,
    minWidth: 0,
  },
  distance: {
    color: '#E7FFF6',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  instruction: {
    color: '#FFFFFF',
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '800',
  },
  maneuver: {
    color: 'rgba(231,255,246,0.88)',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
    textTransform: 'uppercase',
  },
  trailingBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  bottomStrip: {
    minHeight: 46,
    backgroundColor: '#086347',
    paddingHorizontal: 18,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  bottomStripCopy: {
    flex: 1,
    minWidth: 0,
  },
  thenLabel: {
    color: 'rgba(199,252,231,0.8)',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  nextInstruction: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  nextIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
