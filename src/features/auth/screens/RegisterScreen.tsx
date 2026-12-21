import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../../../context/AuthContext';
import { useRide } from '../../../context/RideContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Register'>;

export function RegisterScreen() {
  const auth = useAuth();
  const ride = useRide();
  const navigation = useNavigation<Nav>();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
    if (!name.trim() || !phone.trim() || !otp.trim()) { setError('Please fill all fields'); return; }
    if (phone.length < 10) { setError('Please enter a valid phone number'); return; }
    setLoading(true); setError('');
    try {
      // Backend creates user on first verify-otp
      const ok = await auth.login(phone.trim(), otp.trim(), name.trim());
      if (!ok) {
        setError('Could not create account. Try again.');
        return;
      }
      ride.setCurrentRide(null);
      navigation.replace('Home');
    } catch (e) {
      setError('Could not register. Check backend connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">

          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <ArrowLeft size={22} color="#A0A0A0" />
            </TouchableOpacity>
            <LinearGradient colors={['#FF6B00', '#FF8C33']} style={styles.logoSmall}>
              <Text style={styles.logoEmoji}>🧭</Text>
            </LinearGradient>
            <View>
              <Text style={styles.heading}>Create Account</Text>
              <Text style={styles.sub}>Join the RideSync community</Text>
            </View>
          </View>

          {/* Form */}
          <View style={styles.form}>
            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {[
              { label: 'YOUR NAME', value: name, setter: setName, placeholder: 'What should we call you?', keyboard: 'default' as const },
              { label: 'PHONE NUMBER', value: phone, setter: setPhone, placeholder: 'Your mobile number', keyboard: 'phone-pad' as const },
            ].map(f => (
              <View key={f.label} style={{ marginBottom: 16 }}>
                <Text style={styles.label}>{f.label}</Text>
                <TextInput
                  style={styles.input}
                  value={f.value}
                  onChangeText={f.setter}
                  placeholder={f.placeholder}
                  placeholderTextColor="#5A5A5A"
                  keyboardType={f.keyboard}
                  selectionColor="#FF6B00"
                />
              </View>
            ))}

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

            <TouchableOpacity onPress={handleRegister} disabled={loading} activeOpacity={0.85} style={{ marginTop: 28 }}>
              <LinearGradient
                colors={loading ? ['#8C3D00', '#8C3D00'] : ['#FF6B00', '#FF8C33']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={styles.btn}
              >
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Create Account</Text>}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.link}>Log In</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: '#0D0D0D' },
  header:    { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 52, paddingHorizontal: 24, paddingBottom: 20 },
  backBtn:   { padding: 4 },
  logoSmall: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  logoEmoji: { fontSize: 18, lineHeight: 20 },
  heading:   { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  sub:       { color: '#A0A0A0', fontSize: 12 },
  form:      { flex: 1, paddingHorizontal: 24, paddingBottom: 32 },
  errorBox:  { backgroundColor: 'rgba(229,57,53,0.15)', borderWidth: 1, borderColor: '#E53935', borderRadius: 10, padding: 12, marginBottom: 16 },
  errorText: { color: '#E53935', fontSize: 13 },
  label:     { color: '#A0A0A0', fontSize: 12, fontWeight: '500', letterSpacing: 0.5, marginBottom: 8 },
  input:     { backgroundColor: '#242424', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 12, color: '#FFFFFF', fontSize: 15, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 0 },
  passRow:   { flexDirection: 'row', alignItems: 'center' },
  eyeBtn:    { position: 'absolute', right: 14, padding: 4 },
  btn:       { height: 54, borderRadius: 30, alignItems: 'center', justifyContent: 'center', shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 8 },
  btnText:   { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  footerText:{ color: '#A0A0A0', fontSize: 14 },
  link:      { color: '#FF6B00', fontSize: 14, fontWeight: '600' },
});
