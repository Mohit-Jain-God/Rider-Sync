import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, ScrollView, Animated, KeyboardAvoidingView, Platform, Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, Hash, QrCode } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { apiClient } from '../../../api/rest/client';
import { useRide } from '../../../context/RideContext';
import { RootStackParamList } from '../../../navigation/AppNavigator';

type Nav = NativeStackNavigationProp<RootStackParamList, 'JoinRide'>;

// Premium Theme Tokens (Matching V3 Architecture)
const T = {
  bg: '#000000',
  surface: '#0D0D0D',
  surfaceElevated: '#1A1A1A',
  border: '#2C2C2C',
  borderActive: '#F97316',
  brand: '#F97316',
  brandDark: '#C2410C',
  text: '#FFFFFF',
  textMuted: '#AEAEB2',
  danger: '#FF453A',
};

function getApiErrorMessage(payload: any, fallback: string): string {
  return payload?.error || payload?.message || fallback;
}

export function JoinRideScreen() {
  const ride = useRide();
  const navigation = useNavigation<Nav>();

  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputs = useRef<(TextInput | null)[]>([]);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  const fullCode = code.join('').toUpperCase();

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 50, friction: 8, useNativeDriver: true })
    ]).start();
  }, []);

  const handleInput = (index: number, value: string) => {
    const char = value.slice(-1).toUpperCase();
    const newCode = [...code];
    newCode[index] = char;
    setCode(newCode);
    setError('');

    if (char && index < 5) {
      inputs.current[index + 1]?.focus();
    }
    if (!char && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !code[index] && index > 0) {
      inputs.current[index - 1]?.focus();
      const newCode = [...code];
      newCode[index - 1] = '';
      setCode(newCode);
    }
  };

  const handleJoin = async () => {
    if (fullCode.length !== 6) { setError('Enter a valid 6-character code.'); return; }

    Keyboard.dismiss();
    setLoading(true);
    setError('');

    try {
      const res = await apiClient.post('/rides/join', { inviteCode: fullCode });
      if (!res.data?.success) {
        setError(getApiErrorMessage(res.data, 'Invalid or expired invite code.'));
        return;
      }

      const r = res.data.data.ride;
      ride.setCurrentRide({
        id: r.id,
        name: r.name,
        inviteCode: r.inviteCode,
        speedLimit: r.speedLimit,
        leaderId: r.leaderId,
        status: r.status,
      });

      navigation.replace('Map');
    } catch (e: any) {
      setError(getApiErrorMessage(e.response?.data, 'Connection failed. Please verify your network and try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7}>
              <ArrowLeft size={20} color={T.text} />
            </TouchableOpacity>
          </View>

          <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>

            <View style={styles.iconWrap}>
              <View style={styles.iconGlow} />
              <LinearGradient colors={[T.brand, T.brandDark]} style={styles.iconBox}>
                <Hash size={36} color="#FFF" />
              </LinearGradient>
            </View>

            <Text style={styles.title}>Join a Ride</Text>
            <Text style={styles.subtitle}>Enter the 6-character invite code shared by the ride leader.</Text>

            {/* Input Row */}
            <View style={styles.codeRow}>
              {code.map((char, i) => {
                const isFocused = focusedIndex === i;
                const isFilled = char.length > 0;

                return (
                  <View key={i} style={[
                    styles.inputContainer,
                    isFilled && styles.inputFilled,
                    isFocused && styles.inputFocused
                  ]}>
                    <TextInput
                      ref={el => { inputs.current[i] = el; }}
                      style={styles.input}
                      value={char}
                      onChangeText={val => handleInput(i, val)}
                      onKeyPress={({ nativeEvent }) => handleKeyPress(i, nativeEvent.key)}
                      onFocus={() => setFocusedIndex(i)}
                      onBlur={() => setFocusedIndex(null)}
                      maxLength={1}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      selectionColor={T.brand}
                      keyboardType="default"
                    />
                  </View>
                );
              })}
            </View>

            {/* Error Message */}
            <View style={styles.errorContainer}>
              {!!error && (
                <Animated.Text style={styles.errorText}>
                  {error}
                </Animated.Text>
              )}
            </View>

            {/* Scan QR Alternative (UI Mockup for Premium Feel) */}
            <TouchableOpacity style={styles.qrBtn} activeOpacity={0.7}>
              <QrCode size={18} color={T.textMuted} />
              <Text style={styles.qrText}>Scan QR Code instead</Text>
            </TouchableOpacity>

          </Animated.View>

          {/* Bottom Action */}
          <View style={styles.footer}>
            <TouchableOpacity
              onPress={handleJoin}
              disabled={loading || fullCode.length !== 6}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={loading || fullCode.length !== 6 ? [T.surfaceElevated, T.surfaceElevated] : [T.brand, T.brandDark]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={[styles.joinBtn, fullCode.length !== 6 && styles.joinBtnDisabled]}
              >
                {loading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={[styles.joinBtnText, fullCode.length !== 6 && { color: T.textMuted }]}>
                    Join Ride
                  </Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: T.bg },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 20,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: T.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: T.border,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  iconWrap: { alignItems: 'center', marginBottom: 32, position: 'relative' },
  iconGlow: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: T.brand,
    opacity: 0.15,
    top: 0,
  },
  iconBox: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: T.brand,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  title: {
    color: T.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    color: T.textMuted,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 40,
    paddingHorizontal: 20,
  },
  codeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  inputContainer: {
    width: '14.5%',
    aspectRatio: 0.8,
    backgroundColor: T.surface,
    borderWidth: 1.5,
    borderColor: T.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  inputFilled: {
    backgroundColor: T.surfaceElevated,
    borderColor: '#4A4A4A',
  },
  inputFocused: {
    borderColor: T.brand,
    backgroundColor: 'rgba(249,115,22,0.05)',
    shadowColor: T.brand,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  input: {
    flex: 1,
    color: T.text,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorContainer: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  errorText: {
    color: T.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  qrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  qrText: {
    color: T.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: 24,
    marginTop: 'auto',
    paddingTop: 20,
  },
  joinBtn: {
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: T.brand,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  joinBtnDisabled: {
    shadowOpacity: 0,
    elevation: 0,
  },
  joinBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
