import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronDown, ChevronUp, HelpCircle, AlertTriangle, Radio } from 'lucide-react-native';
import { BottomTabBar } from '../components/BottomTabBar';

const FAQ = [
  { q: 'How does live tracking work?',      a: "RideSync uses your device's GPS to send your location to the group every 3 seconds. All riders in the group see each other's real-time position on the map." },
  { q: 'What is the SOS button for?',       a: 'The SOS button broadcasts an emergency alert to all riders in your group. Everyone receives a notification and your marker turns red on the map.' },
  { q: 'How do speed alerts work?',         a: 'The ride leader sets a speed limit when creating the ride. If any rider exceeds this limit, an alert banner appears on all screens and a message is sent to the group chat.' },
  { q: 'How do I invite riders?',           a: 'When you create a ride, you get a unique 6-character invite code. Share this code and riders can join using the "Join Ride" option from the home screen.' },
  { q: 'Can I use RideSync offline?',       a: 'No, RideSync requires an active internet connection for real-time tracking and group communication. Keep mobile data on throughout your ride.' },
  { q: 'Who can end the ride?',             a: 'Only the ride leader can end an active ride. When ended, all riders are notified and tracking stops.' },
];

const FEATURES = [
  { Icon: Radio,         label: 'Live GPS',   color: '#FF6B00', bg: 'rgba(255,107,0,0.1)',   border: 'rgba(255,107,0,0.2)' },
  { Icon: AlertTriangle, label: 'SOS Alert',  color: '#E53935', bg: 'rgba(229,57,53,0.1)',   border: 'rgba(229,57,53,0.2)' },
  { emoji: '👥',         label: 'Group Ride', color: '#1D9E75', bg: 'rgba(29,158,117,0.1)',  border: 'rgba(29,158,117,0.2)' },
];

export function HelpScreen() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <LinearGradient colors={['#1A1A1A', '#0D0D0D']} style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <HelpCircle size={20} color="#FF6B00" />
          <Text style={styles.title}>Help & FAQ</Text>
        </View>
        <Text style={styles.sub}>Everything you need to ride with the group</Text>
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 16 }}>

        {/* Feature cards */}
        <View style={styles.featuresRow}>
          {FEATURES.map(f => (
            <View key={f.label} style={[styles.featureCard, { backgroundColor: f.bg, borderColor: f.border }]}>
              {'emoji' in f ? <Text style={styles.featureEmoji}>{f.emoji}</Text> : <f.Icon size={20} color={f.color} />}
              <Text style={styles.featureLabel}>{f.label}</Text>
            </View>
          ))}
        </View>

        {/* FAQ */}
        <Text style={styles.faqTitle}>Frequently Asked Questions</Text>
        {FAQ.map((item, i) => (
          <View key={i} style={styles.faqCard}>
            <TouchableOpacity
              onPress={() => setOpenIdx(openIdx === i ? null : i)}
              style={styles.faqRow}
              activeOpacity={0.7}
            >
              <Text style={styles.faqQ}>{item.q}</Text>
              {openIdx === i
                ? <ChevronUp size={16} color="#FF6B00" />
                : <ChevronDown size={16} color="#5A5A5A" />
              }
            </TouchableOpacity>
            {openIdx === i && (
              <View style={styles.faqAnswer}>
                <Text style={styles.faqA}>{item.a}</Text>
              </View>
            )}
          </View>
        ))}

        {/* Contact */}
        <View style={styles.contactCard}>
          <Text style={styles.contactTitle}>Need more help?</Text>
          <Text style={styles.contactSub}>Can't find what you're looking for? Reach out to our team.</Text>
          <TouchableOpacity activeOpacity={0.85}>
            <LinearGradient colors={['#FF6B00', '#FF8C33']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.contactBtn}>
              <Text style={styles.contactBtnText}>Contact Support</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <BottomTabBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: '#0D0D0D' },
  header:        { paddingTop: 20, paddingHorizontal: 24, paddingBottom: 20 },
  title:         { color: '#FFF', fontSize: 22, fontWeight: '800' },
  sub:           { color: '#A0A0A0', fontSize: 13 },
  featuresRow:   { flexDirection: 'row', gap: 10, marginBottom: 24 },
  featureCard:   { flex: 1, borderWidth: 1, borderRadius: 14, padding: 14, alignItems: 'center', gap: 8 },
  featureEmoji:  { fontSize: 20, lineHeight: 22 },
  featureLabel:  { color: '#FFF', fontSize: 11, fontWeight: '600', textAlign: 'center' },
  faqTitle:      { color: '#FFF', fontSize: 15, fontWeight: '700', marginBottom: 14 },
  faqCard:       { backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 14, marginBottom: 8, overflow: 'hidden' },
  faqRow:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 },
  faqQ:          { color: '#FFF', fontSize: 13, fontWeight: '600', flex: 1, marginRight: 10 },
  faqAnswer:     { paddingHorizontal: 14, paddingBottom: 14 },
  faqA:          { color: '#A0A0A0', fontSize: 13, lineHeight: 20 },
  contactCard:   { marginTop: 8, backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 16, padding: 20 },
  contactTitle:  { color: '#FFF', fontSize: 15, fontWeight: '700', marginBottom: 8 },
  contactSub:    { color: '#A0A0A0', fontSize: 13, marginBottom: 14 },
  contactBtn:    { borderRadius: 30, paddingVertical: 10, paddingHorizontal: 24, alignSelf: 'flex-start', shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 },
  contactBtnText:{ color: '#FFF', fontSize: 14, fontWeight: '700' },
});
