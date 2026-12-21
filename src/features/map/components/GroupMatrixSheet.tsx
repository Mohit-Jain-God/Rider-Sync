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
import { X, Phone, Navigation, ShieldAlert, Wifi } from 'lucide-react-native';
import type { Theme } from '../screens/MapScreen';

const { height: SCREEN_H } = Dimensions.get('window');

interface GroupMatrixSheetProps {
  visible: boolean;
  T: Theme;
  features: GeoJSON.Feature<GeoJSON.Point>[];
  currentUserId: string;
  onClose: () => void;
  onPingRider?: (userId: string) => void;
}

export function GroupMatrixSheet({
  visible,
  T,
  features,
  currentUserId,
  onClose,
  onPingRider,
}: GroupMatrixSheetProps) {
  const slideY = useRef(new Animated.Value(SCREEN_H)).current;

  useEffect(() => {
    Animated.spring(slideY, {
      toValue: visible ? 0 : SCREEN_H,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  }, [visible]);

  if (!visible) return null;

  // Extract riders from features
  const riders = features.map(f => {
    const coords = f.geometry.coordinates as [number, number];
    return {
      userId: f.properties?.userId as string,
      userName: f.properties?.userName as string,
      speedKmh: f.properties?.speedKmh as number,
      isLeader: f.properties?.isLeader as boolean,
      isSOS: f.properties?.isSOS as boolean,
      bearing: f.properties?.bearing as number,
      longitude: coords[0],
      latitude: coords[1],
    };
  });

  // Sort: SOS first, then Leader, then Alphabetical
  riders.sort((a, b) => {
    if (a.isSOS && !b.isSOS) return -1;
    if (!a.isSOS && b.isSOS) return 1;
    if (a.isLeader && !b.isLeader) return -1;
    if (!a.isLeader && b.isLeader) return 1;
    return a.userName.localeCompare(b.userName);
  });

  return (
    <TouchableWithoutFeedback onPress={onClose}>
      <View style={[StyleSheet.absoluteFillObject, { zIndex: 200 }]}>
        {/* Backdrop */}
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: T.overlay }]} />

        <TouchableWithoutFeedback onPress={() => { }}>
          <Animated.View
            style={[
              styles.sheet,
              { backgroundColor: T.surfaceSheet, transform: [{ translateY: slideY }] },
            ]}
          >
            {/* Handle */}
            <View style={{ alignItems: 'center', paddingTop: 12, paddingBottom: 4 }}>
              <View style={[styles.handle, { backgroundColor: T.textTertiary }]} />
            </View>

            {/* Header */}
            <View style={styles.sheetHdr}>
              <View>
                <Text style={[styles.sheetTitle, { color: T.textPrimary }]}>Group Matrix</Text>
                <Text style={[styles.sheetSubtitle, { color: T.brand }]}>
                  {riders.length} {riders.length === 1 ? 'Rider' : 'Riders'} Online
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
              {riders.length === 0 ? (
                <View style={styles.emptyState}>
                  <Wifi size={32} color={T.textTertiary} style={{ marginBottom: 12 }} />
                  <Text style={{ color: T.textSecondary, fontSize: 15 }}>Waiting for riders to connect...</Text>
                </View>
              ) : (
                riders.map((rider) => {
                  const isMe = rider.userId === currentUserId;
                  const isStopped = rider.speedKmh === 0;

                  return (
                    <View
                      key={rider.userId}
                      style={[
                        styles.riderCard,
                        { backgroundColor: T.surfaceElevated, borderColor: T.borderStrong },
                        rider.isSOS && { borderColor: T.danger, borderWidth: 1.5, backgroundColor: 'rgba(255, 69, 58, 0.08)' }
                      ]}
                    >
                      {/* Avatar / Status Dot */}
                      <View style={styles.avatarWrap}>
                        <View style={[styles.avatar, { backgroundColor: rider.isSOS ? T.danger : rider.isLeader ? T.warning : T.surfaceSub }]}>
                          <Text style={[styles.avatarTxt, { color: rider.isSOS || rider.isLeader ? '#000' : T.textPrimary }]}>
                            {rider.userName.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        {/* Online Indicator */}
                        <View style={[styles.onlineDot, { backgroundColor: isStopped ? T.warning : T.success, borderColor: T.surfaceElevated }]} />
                      </View>

                      {/* Info */}
                      <View style={styles.infoCol}>
                        <View style={styles.nameRow}>
                          <Text style={[styles.riderName, { color: T.textPrimary }]} numberOfLines={1}>
                            {rider.userName} {isMe ? '(You)' : ''}
                          </Text>
                          {rider.isLeader && (
                            <View style={[styles.badge, { backgroundColor: T.brandSoft, borderColor: T.brand }]}>
                              <Text style={[styles.badgeTxt, { color: T.brand }]}>LEADER</Text>
                            </View>
                          )}
                          {rider.isSOS && (
                            <View style={[styles.badge, { backgroundColor: T.danger }]}>
                              <Text style={[styles.badgeTxt, { color: '#FFF' }]}>SOS</Text>
                            </View>
                          )}
                        </View>

                        {/* Telemetry Row */}
                        <View style={styles.telemetryRow}>
                          <Navigation
                            size={12}
                            color={T.textSecondary}
                            style={{ transform: [{ rotate: `${rider.bearing}deg` }] }}
                          />
                          <Text style={[styles.telemetryTxt, { color: isStopped ? T.warning : T.textSecondary }]}>
                            {isStopped ? 'Stopped' : `${rider.speedKmh} km/h`}
                          </Text>
                        </View>
                      </View>

                      {/* Actions */}
                      {!isMe && (
                        <View style={styles.actionCol}>
                          {rider.isSOS && (
                            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: T.danger }]} activeOpacity={0.8}>
                              <ShieldAlert size={16} color="#FFF" />
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={[styles.actionBtn, { backgroundColor: T.surfaceGlass, borderColor: T.borderStrong }]}
                            onPress={() => onPingRider?.(rider.userId)}
                            activeOpacity={0.8}
                          >
                            <Phone size={16} color={T.textPrimary} />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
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
  emptyState: { padding: 40, alignItems: 'center', justifyContent: 'center' },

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
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  badgeTxt: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  telemetryRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  telemetryTxt: { fontSize: 13, fontWeight: '600' },
  actionCol: { flexDirection: 'row', gap: 8 },
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
