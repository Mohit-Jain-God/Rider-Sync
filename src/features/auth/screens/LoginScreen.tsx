import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Eye, EyeOff } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../../../context/AuthContext';
import { useRide } from '../../../context/RideContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Login'>;

export function LoginScreen() {
  const auth = useAuth();
  const ride = useRide();
  const navigation = useNavigation<Nav>();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!phone.trim() || !otp.trim()) { setError('Please enter phone and OTP'); return; }
    setLoading(true); setError('');
    try {
      const ok = await auth.login(phone.trim(), otp.trim());
      if (!ok) {
        setError('Login failed. Check OTP and try again.');
        return;
      }

      // Clear any previous ride; user can create/join after login
      ride.setCurrentRide(null);
      navigation.replace('Home');
    } catch (e) {
      setError('Could not login. Check backend connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">

          {/* Hero */}
          <LinearGradient colors={['#1A1A1A', '#0D0D0D']} style={styles.hero}>
            <LinearGradient colors={['#FF6B00', '#FF8C33']} style={styles.logoBox}>
              <Text style={styles.logoEmoji}>🧭</Text>
            </LinearGradient>
            <Text style={styles.appName}>RideSync</Text>
            <Text style={styles.tagline}>Real-time group ride coordination</Text>
          </LinearGradient>

          {/* Form */}
          <View style={styles.form}>
            <Text style={styles.heading}>Welcome back</Text>

            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Text style={styles.label}>PHONE NUMBER</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="Enter your phone number"
              placeholderTextColor="#5A5A5A"
              keyboardType="phone-pad"
              selectionColor="#FF6B00"
            />

            <Text style={styles.label}>OTP</Text>
            <View style={styles.passRow}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                value={otp}
                onChangeText={setOtp}
                placeholder="Enter OTP (any value in MVP backend)"
                placeholderTextColor="#5A5A5A"
                secureTextEntry={!showPass}
                selectionColor="#FF6B00"
              />
              <TouchableOpacity onPress={() => setShowPass(v => !v)} style={styles.eyeBtn}>
                {showPass ? <EyeOff size={18} color="#5A5A5A" /> : <Eye size={18} color="#5A5A5A" />}
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={handleLogin} disabled={loading} activeOpacity={0.85} style={{ marginTop: 28 }}>
              <LinearGradient
                colors={loading ? ['#8C3D00', '#8C3D00'] : ['#FF6B00', '#FF8C33']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={styles.btn}
              >
                {loading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.btnText}>Log In</Text>}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={() => {
                auth.skipToGuestLogin();
                navigation.replace('Home');
              }} 
              activeOpacity={0.7} 
              style={styles.guestBtn}
            >
              <Text style={styles.guestBtnText}>Quick Access (Guest Mode)</Text>
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>New to RideSync? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <Text style={styles.link}>Create Account</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.demoBox}>
              <Text style={styles.demoText}>🧭 MVP Mode — Backend accepts any OTP</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: '#0D0D0D' },
  hero:      { paddingTop: 52, paddingBottom: 32, alignItems: 'center' },
  logoBox:   { width: 72, height: 72, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 16, shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 10 },
  logoEmoji: { fontSize: 32, lineHeight: 36 },
  appName:   { color: '#FFFFFF', fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  tagline:   { color: '#A0A0A0', fontSize: 13, marginTop: 6 },
  form:      { flex: 1, paddingHorizontal: 24, paddingBottom: 32, paddingTop: 8 },
  heading:   { color: '#FFFFFF', fontSize: 20, fontWeight: '700', marginBottom: 24, marginTop: 8 },
  errorBox:  { backgroundColor: 'rgba(229,57,53,0.15)', borderWidth: 1, borderColor: '#E53935', borderRadius: 10, padding: 12, marginBottom: 16 },
  errorText: { color: '#E53935', fontSize: 13 },
  label:     { color: '#A0A0A0', fontSize: 12, fontWeight: '500', letterSpacing: 0.5, marginBottom: 8 },
  input:     { backgroundColor: '#242424', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 12, color: '#FFFFFF', fontSize: 15, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 16 },
  passRow:   { flexDirection: 'row', alignItems: 'center', marginBottom: 0 },
  eyeBtn:    { position: 'absolute', right: 14, padding: 4 },
  btn:       { height: 54, borderRadius: 30, alignItems: 'center', justifyContent: 'center', shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 8 },
  btnText:   { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  footerText:{ color: '#A0A0A0', fontSize: 14 },
  link:      { color: '#FF6B00', fontSize: 14, fontWeight: '600' },
  demoBox:   { marginTop: 32, padding: 14, backgroundColor: '#1A1A1A', borderRadius: 12, borderWidth: 1, borderColor: '#2C2C2C' },
  demoText:  { color: '#5A5A5A', fontSize: 12, textAlign: 'center' },
  guestBtn:  { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginTop: 12, borderWidth: 1, borderColor: '#2C2C2C', backgroundColor: 'transparent' },
  guestBtnText: { color: '#A0A0A0', fontSize: 14, fontWeight: '600' },
});
