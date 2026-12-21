import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Plus, Hash, ChevronRight, Clock, Users, Compass, RotateCcw } from 'lucide-react-native';
import Svg, { Path, Rect, Line } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useApp } from '../context/AppContext';
import { BottomTabBar } from '../components/BottomTabBar';
import { RootStackParamList } from '../navigation/AppNavigator';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const RECENT_RIDES = [
  { id: 'r1', name: 'Mumbai → Pune Express',    date: 'Apr 14', riders: 12, distance: '148 km', path: 'M 20 100 C 60 85 100 70 140 52 C 180 35 210 25 240 20' },
  { id: 'r2', name: 'Mumbai → Lonavala Twisties',date: 'Apr 10', riders: 8,  distance: '83 km',  path: 'M 20 90 C 60 78 100 65 140 52 C 170 42 195 35 230 30' },
  { id: 'r3', name: 'Coastal Highway — Alibaug', date: 'Apr 5',  riders: 6,  distance: '120 km', path: 'M 20 40 C 60 55 100 80 140 100 C 175 115 210 110 240 105' },
];

function RouteLine({ path }: { path: string }) {
  return (
    <Svg width={64} height={36} viewBox="0 0 260 120">
      <Rect width="260" height="120" fill="#242424" rx="6" />
      <Path d={path} fill="none" stroke="#FF6B00" strokeWidth="12" strokeLinecap="round" opacity={0.18} />
      <Path d={path} fill="none" stroke="#FF6B00" strokeWidth="5" strokeLinecap="round" />
    </Svg>
  );
}

export function HomeScreen() {
  const { user, currentRide } = useApp();
  const navigation = useNavigation<Nav>();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <LinearGradient colors={['#1A1A1A', '#0D0D0D']} style={styles.header}>
        <Text style={styles.welcomeText}>Welcome back,</Text>
        <Text style={styles.nameText}>{user?.name || 'Rider'} 🧭</Text>
      </LinearGradient>

      <ScrollView style={styles.scroll} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>

        {/* Active Ride Banner */}
        {currentRide && (
          <TouchableOpacity onPress={() => navigation.navigate('Map')} activeOpacity={0.9} style={{ marginBottom: 24 }}>
            <LinearGradient colors={['#FF6B00', '#FF8C33']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.activeBanner}>
              <View>
                <Text style={styles.activeBadge}>ACTIVE RIDE</Text>
                <Text style={styles.activeName}>{currentRide.name}</Text>
                <Text style={styles.activeInfo}>Code: {currentRide.inviteCode} · Limit: {currentRide.speedLimit} km/h</Text>
              </View>
              <View style={styles.activeRight}>
                <View style={styles.pulseDot} />
                <ChevronRight size={20} color="#fff" />
              </View>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* Start a Ride */}
        <Text style={styles.sectionTitle}>Start a Ride</Text>
        <View style={styles.actionRow}>
          {[
            { label: 'Create Ride', sub: 'Plan a new route',  colors: ['#FF6B00','#FF8C33'] as const, Icon: Plus,    route: 'CreateRide' },
            { label: 'Join Ride',   sub: 'Enter invite code', colors: ['#1D9E75','#2EC99A'] as const, Icon: Hash,    route: 'JoinRide'   },
            { label: 'Discover',    sub: 'Past rides',        colors: ['#7C3AED','#A78BFA'] as const, Icon: Compass, route: 'CreateRide' },
          ].map(card => (
            <TouchableOpacity
              key={card.label}
              onPress={() => navigation.navigate(card.route as any)}
              style={styles.actionCard}
              activeOpacity={0.8}
            >
              <LinearGradient colors={card.colors} style={styles.actionIcon}>
                <card.Icon size={24} color="#fff" />
              </LinearGradient>
              <Text style={styles.actionLabel}>{card.label}</Text>
              <Text style={styles.actionSub}>{card.sub}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Rides */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Rides</Text>
          <TouchableOpacity onPress={() => navigation.navigate('CreateRide', { tab: 'discover' })}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>

        {RECENT_RIDES.map(ride => (
          <View key={ride.id} style={styles.rideCard}>
            <View style={styles.rideLeft}>
              <View style={{ borderRadius: 8, overflow: 'hidden' }}>
                <RouteLine path={ride.path} />
              </View>
              <View style={styles.rideInfo}>
                <Text style={styles.rideName}>{ride.name}</Text>
                <View style={styles.rideStats}>
                  <View style={styles.statChip}>
                    <Clock size={10} color="#A0A0A0" />
                    <Text style={styles.statText}>{ride.date}</Text>
                  </View>
                  <View style={styles.statChip}>
                    <Users size={10} color="#A0A0A0" />
                    <Text style={styles.statText}>{ride.riders}</Text>
                  </View>
                  <Text style={styles.distText}>{ride.distance}</Text>
                </View>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('CreateRide')}
              style={styles.againBtn}
              activeOpacity={0.7}
            >
              <RotateCcw size={11} color="#FF6B00" />
              <Text style={styles.againText}>Again</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>

      <BottomTabBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: '#0D0D0D' },
  header:       { paddingTop: 20, paddingHorizontal: 24, paddingBottom: 20 },
  welcomeText:  { color: '#A0A0A0', fontSize: 13, marginBottom: 4 },
  nameText:     { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  scroll:       { flex: 1 },
  activeBanner: { borderRadius: 16, padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8, marginTop: 16 },
  activeBadge:  { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 4 },
  activeName:   { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginBottom: 2 },
  activeInfo:   { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
  activeRight:  { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pulseDot:     { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  sectionTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginBottom: 14, marginTop: 8 },
  sectionHeader:{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  seeAll:       { color: '#FF6B00', fontSize: 12, fontWeight: '600' },
  actionRow:    { flexDirection: 'row', gap: 10, marginBottom: 28 },
  actionCard:   { flex: 1, backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 16, padding: 14, alignItems: 'center', gap: 8 },
  actionIcon:   { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actionLabel:  { color: '#FFFFFF', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  actionSub:    { color: '#A0A0A0', fontSize: 10, textAlign: 'center' },
  rideCard:     { backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 14, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  rideLeft:     { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  rideInfo:     { flex: 1 },
  rideName:     { color: '#FFFFFF', fontSize: 13, fontWeight: '600', marginBottom: 4 },
  rideStats:    { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  statChip:     { flexDirection: 'row', alignItems: 'center', gap: 3 },
  statText:     { color: '#A0A0A0', fontSize: 11 },
  distText:     { color: '#FF6B00', fontSize: 11, fontWeight: '600' },
  againBtn:     { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,107,0,0.1)', borderWidth: 1, borderColor: 'rgba(255,107,0,0.25)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  againText:    { color: '#FF6B00', fontSize: 11, fontWeight: '700' },
});
