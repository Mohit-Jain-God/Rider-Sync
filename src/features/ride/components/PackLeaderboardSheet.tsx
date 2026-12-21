import React, { useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
  Animated,
  Dimensions,
} from 'react-native';
import { X, Navigation } from 'lucide-react-native';
import { calculateDistanceString } from '../../../utils/geoUtils';
import type { Theme } from '../../map/screens/MapScreen';

const { height: SCREEN_H } = Dimensions.get('window');

export interface LeaderboardRider {
  id: string;
  name: string;
  state: 'ONLINE' | 'STALE' | 'OFFLINE';
  latitude: number;
  longitude: number;
  speedKmh?: number;
}

interface PackLeaderboardSheetProps {
  isVisible: boolean;
  onClose: () => void;
  riders: LeaderboardRider[];
  localRiderLocation: { latitude: number; longitude: number } | null;
  T: Theme;
}

export function PackLeaderboardSheet({
  isVisible,
  onClose,
  riders,
  localRiderLocation,
  T,
}: PackLeaderboardSheetProps) {
  const slideY = useRef(new Animated.Value(SCREEN_H)).current;

  useEffect(() => {
    Animated.spring(slideY, {
      toValue: isVisible ? 0 : SCREEN_H,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  }, [isVisible]);

  if (!isVisible) return null;

  const getStatusColor = (state: string) => {
    if (state === 'ONLINE') return T.success;
    if (state === 'STALE') return T.warning;
    return T.danger;
  };

  return (
    <TouchableWithoutFeedback onPress={onClose}>
      <View style={[StyleSheet.absoluteFillObject, { zIndex: 200 }]}>
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: T.overlay }]} />

        <TouchableWithoutFeedback onPress={() => { }}>
          <Animated.View
            style={[
              styles.sheet,
              { backgroundColor: T.surfaceSheet, transform: [{ translateY: slideY }] },
            ]}
          >
            <View style={{ alignItems: 'center', paddingTop: 12, paddingBottom: 4 }}>
              <View style={[styles.handle, { backgroundColor: T.textTertiary }]} />
            </View>

            <View style={styles.sheetHdr}>
              <View>
                <Text style={[styles.sheetTitle, { color: T.textPrimary }]}>ETA Matrix</Text>
                <Text style={[styles.sheetSubtitle, { color: T.brand }]}>
                  Pack Leaderboard
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: T.surfaceSub }]}
                activeOpacity={0.7}
              >
                <X size={16} color={T.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48, paddingHorizontal: 16 }}>
              {riders.map((rider) => {
                const distanceStr = calculateDistanceString(
                  localRiderLocation?.longitude,
                  localRiderLocation?.latitude,
                  rider.longitude,
                  rider.latitude
                );

                return (
                  <View
                    key={rider.id}
                    style={[
                      styles.riderCard,
                      { backgroundColor: T.surfaceElevated, borderColor: T.borderStrong },
                    ]}
                  >
                    <View style={styles.avatarWrap}>
                      <View style={[styles.avatar, { backgroundColor: T.surfaceSub }]}>
                        <Text style={[styles.avatarTxt, { color: T.textPrimary }]}>
                          {rider.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={[styles.onlineDot, { backgroundColor: getStatusColor(rider.state), borderColor: T.surfaceElevated }]} />
                    </View>

                    <View style={styles.infoCol}>
                      <View style={styles.nameRow}>
                        <Text style={[styles.riderName, { color: T.textPrimary }]} numberOfLines={1}>
                          {rider.name}
                        </Text>
                      </View>
                      <View style={styles.telemetryRow}>
                        <Text style={[styles.telemetryTxt, { color: T.textSecondary }]}>
                          {distanceStr} away
                        </Text>
                      </View>
                    </View>

                    <View style={styles.actionCol}>
                      <Text style={[styles.speedTxt, { color: T.textPrimary }]}>
                        {Math.round(rider.speedKmh ?? 0)} km/h
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </Animated.View>
        </TouchableWithoutFeedback>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: SCREEN_H * 0.75,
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
  sheetHdr: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: 20,
    paddingBottom: 16,
  },
  sheetTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  sheetSubtitle: { fontSize: 13, fontWeight: '700', marginTop: 2, letterSpacing: 0.5, textTransform: 'uppercase' },
  closeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  riderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  avatarWrap: { position: 'relative', marginRight: 14 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTxt: { fontSize: 18, fontWeight: '800' },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  infoCol: { flex: 1, justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  riderName: { fontSize: 16, fontWeight: '700', maxWidth: '70%' },
  telemetryRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  telemetryTxt: { fontSize: 13, fontWeight: '600' },
  actionCol: { alignItems: 'flex-end', justifyContent: 'center' },
  speedTxt: { fontSize: 16, fontWeight: '800' },
});
