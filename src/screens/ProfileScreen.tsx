import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { LogOut, Edit3, Star, MapPin, ChevronRight, Route, Gauge, Shield } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useApp } from '../context/AppContext';
import { MOCK_GARAGE } from '../utils/mockData';
import { BottomTabBar } from '../components/BottomTabBar';
import { RootStackParamList } from '../navigation/AppNavigator';

type Nav = NativeStackNavigationProp<RootStackParamList>;

function CrownIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <Path d="M2 20h20M5 20L3 8l6 4 3-6 3 6 6-4-2 12" />
    </Svg>
  );
}

const STATS = [
  { label: 'Total Rides',   value: '28',       icon: '🗺️' },
  { label: 'Distance',      value: '3,420 km', icon: '📍' },
  { label: 'Group Rides',   value: '12',       icon: '👥' },
  { label: 'Hours Riding',  value: '64h',      icon: '⏱️' },
];

export function ProfileScreen() {
  const { user, setUser, setCurrentRide } = useApp();
  const navigation = useNavigation<Nav>();
  const initials = user?.name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'CR';

  const handleLogout = () => {
    setUser(null);
    setCurrentRide(null);
    navigation.replace('Login');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <LinearGradient colors={['#1A1A1A', '#0D0D0D']} style={styles.header}>
        <LinearGradient colors={['#FF6B00', '#FF8C33']} style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={styles.name}>{user?.name || 'Rider'}</Text>
            <CrownIcon size={16} color="#FF6B00" />
          </View>
          <Text style={styles.phone}>📞 {user?.phone || '+91 9999 999 999'}</Text>
          <View style={styles.roleBadge}>
            <Star size={10} color="#FF6B00" fill="#FF6B00" />
            <Text style={styles.roleText}>Ride Leader</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.editBtn}>
          <Edit3 size={15} color="#A0A0A0" />
        </TouchableOpacity>
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          {STATS.map(s => (
            <View key={s.label} style={styles.statCard}>
              <Text style={{ fontSize: 20 }}>{s.icon}</Text>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Garage */}
        <View style={styles.section}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Route size={16} color="#FF6B00" />
            <Text style={styles.sectionTitle}>My Garage</Text>
          </View>
          {MOCK_GARAGE.map(bike => (
            <View key={bike.id} style={styles.bikeCard}>
              <View style={styles.bikeIcon}>
                <Text style={{ fontSize: 28 }}>🧭</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.bikeName}>{bike.name}</Text>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 3 }}>
                  <Text style={styles.bikeStat}>{bike.year}</Text>
                  <Text style={styles.bikeStat}>{bike.cc}cc</Text>
                  <Text style={styles.bikeStat}>{bike.color}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 }}>
                  <MapPin size={11} color="#FF6B00" />
                  <Text style={{ color: '#FF8C33', fontSize: 11, fontWeight: '600' }}>{bike.mileage}</Text>
                </View>
              </View>
              <ChevronRight size={18} color="#5A5A5A" />
            </View>
          ))}
          <TouchableOpacity style={styles.addBikeBtn}>
            <Text style={{ color: '#5A5A5A', fontSize: 13 }}>+ Add a bike</Text>
          </TouchableOpacity>
        </View>

        {/* Settings */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { marginBottom: 12 }]}>Settings</Text>
          {[
            { Icon: Shield, iconColor: '#1D9E75', bg: '#1D9E7520', label: 'Privacy & Safety', sub: 'Emergency contacts, SOS settings' },
            { Icon: Gauge,  iconColor: '#1565C0', bg: '#1565C020', label: 'Ride Preferences',  sub: 'Speed units, notifications' },
          ].map(item => (
            <TouchableOpacity key={item.label} style={styles.settingRow} activeOpacity={0.7}>
              <View style={[styles.settingIcon, { backgroundColor: item.bg }]}>
                <item.Icon size={16} color={item.iconColor} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{item.label}</Text>
                <Text style={styles.settingSub}>{item.sub}</Text>
              </View>
              <ChevronRight size={16} color="#5A5A5A" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn} activeOpacity={0.7}>
          <LogOut size={18} color="#E53935" />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>

      <BottomTabBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: '#0D0D0D' },
  header:       { paddingTop: 20, paddingHorizontal: 24, paddingBottom: 24, flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar:       { width: 68, height: 68, borderRadius: 20, alignItems: 'center', justifyContent: 'center', shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 8 },
  avatarText:   { color: '#fff', fontSize: 22, fontWeight: '900' },
  name:         { color: '#FFF', fontSize: 20, fontWeight: '800' },
  phone:        { color: '#A0A0A0', fontSize: 12, marginTop: 3 },
  roleBadge:    { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,107,0,0.15)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, marginTop: 6, alignSelf: 'flex-start' },
  roleText:     { color: '#FF6B00', fontSize: 11, fontWeight: '700' },
  editBtn:      { backgroundColor: '#242424', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 10, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  statsGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  statCard:     { flex: 1, minWidth: '45%', backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 14, padding: 14 },
  statValue:    { color: '#FFF', fontSize: 18, fontWeight: '800', marginTop: 8, marginBottom: 2 },
  statLabel:    { color: '#A0A0A0', fontSize: 11 },
  section:      { marginBottom: 20 },
  sectionTitle: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  bikeCard:     { backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  bikeIcon:     { width: 56, height: 56, borderRadius: 14, backgroundColor: '#242424', alignItems: 'center', justifyContent: 'center' },
  bikeName:     { color: '#FFF', fontSize: 15, fontWeight: '700' },
  bikeStat:     { color: '#A0A0A0', fontSize: 12 },
  addBikeBtn:   { marginTop: 10, height: 44, backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderStyle: 'dashed', borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  settingRow:   { backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  settingIcon:  { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  settingLabel: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  settingSub:   { color: '#A0A0A0', fontSize: 11, marginTop: 2 },
  logoutBtn:    { height: 48, backgroundColor: 'rgba(229,57,53,0.1)', borderWidth: 1, borderColor: 'rgba(229,57,53,0.3)', borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  logoutText:   { color: '#E53935', fontSize: 15, fontWeight: '700' },
});
