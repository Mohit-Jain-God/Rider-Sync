import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Switch, ActivityIndicator, FlatList, Dimensions, Alert,
} from 'react-native';
import * as Location from 'expo-location';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Rect, Line } from 'react-native-svg';
import {
  ArrowLeft, Plus, X, MapPin, Clock, Navigation,
  RotateCcw, Mountain, Users, Lock, Zap, Copy, Check, ChevronRight,
} from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { apiClient } from '../../../api/rest/client';
import { useAuth } from '../../../context/AuthContext';
import { useRide } from '../../../context/RideContext';
import MapboxGL, { getPublicMapboxToken } from '../../../utils/MapboxConfig';
import { getApiBaseUrl } from '../../../utils/networkConfig';
import { RootStackParamList } from '../../../navigation/AppNavigator';

type Nav = NativeStackNavigationProp<RootStackParamList, 'CreateRide'>;
type RouteProps = NativeStackScreenProps<RootStackParamList, 'CreateRide'>['route'];

function generateCode(): string {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => c[Math.floor(Math.random() * c.length)]).join('');
}

function getApiErrorMessage(payload: any, fallback: string): string {
  return payload?.error || payload?.message || fallback;
}

interface Waypoint { id: string; label: string; type: 'start' | 'stop' | 'end'; coords?: number[]; }

const PREDEFINED_ROUTES = [
  { id: 'r1', name: 'Mumbai → Pune Express',     distance: '148 km', time: '3h 15min', elevation: '420 m', riders: 12, surface: 'Tarmac',  waypoints: ['Mumbai, Maharashtra', 'Khopoli, Maharashtra', 'Pune, Maharashtra'],     svgPath: 'M 20 160 C 40 140 60 130 90 110 C 120 90 140 80 170 72 C 195 65 210 60 240 55' },
  { id: 'r2', name: 'Mumbai → Lonavala Twisties', distance: '83 km',  time: '1h 45min', elevation: '650 m', riders: 8,  surface: 'Tarmac',  waypoints: ['Bandra, Mumbai', 'Khalapur Toll', 'Lonavala'],                          svgPath: 'M 20 140 C 50 120 70 105 100 92 C 130 79 155 72 180 65' },
  { id: 'r3', name: 'Coastal Highway — Alibaug',  distance: '120 km', time: '2h 30min', elevation: '180 m', riders: 6,  surface: 'Tarmac',  waypoints: ['Worli Sea Face, Mumbai', 'Alibaug', 'Murud Beach'],                    svgPath: 'M 20 80 C 40 90 60 110 85 130 C 110 150 135 160 165 165 C 185 168 205 166 230 162' },
  { id: 'r4', name: 'Pune → Mahabaleshwar Ghats', distance: '122 km', time: '2h 50min', elevation: '1100 m',riders: 9,  surface: 'Mixed',   waypoints: ['Pune, Maharashtra', 'Wai', 'Mahabaleshwar'],                           svgPath: 'M 20 155 C 50 140 75 120 95 100 C 115 80 130 60 145 42 C 158 26 170 18 185 14' },
  { id: 'r5', name: 'Bandra Night Cruise',         distance: '28 km',  time: '45min',    elevation: '30 m',  riders: 14, surface: 'Tarmac',  waypoints: ['Bandra, Mumbai', 'Marine Drive', 'Worli Sea Link'],                   svgPath: 'M 20 100 C 55 98 85 96 115 97 C 140 98 165 100 195 98' },
];

const VEHICLES = ['Motorcycle', 'Cruiser', 'Sport Bike', 'Adventure Tourer', 'Scooter', 'Other'];
const SURFACES = ['Tarmac', 'Gravel', 'Dirt', 'Mixed', 'Off-road'];

function RouteMiniMap({ path }: { path: string }) {
  return (
    <Svg width="100%" height={80} viewBox="0 0 260 180">
      <Rect width="260" height="180" fill="#1A1A1A" rx="8" />
      {[30, 60, 90, 120, 150].map(y => <Line key={y} x1="0" y1={y} x2="260" y2={y} stroke="#242424" strokeWidth="1" />)}
      {[52, 104, 156, 208].map(x => <Line key={x} x1={x} y1="0" x2={x} y2="180" stroke="#242424" strokeWidth="1" />)}
      <Path d={path} fill="none" stroke="#FF6B00" strokeWidth="6" strokeLinecap="round" opacity={0.15} />
      <Path d={path} fill="none" stroke="#FF6B00" strokeWidth="3" strokeLinecap="round" />
    </Svg>
  );
}

export function CreateRideScreen() {
  const auth = useAuth();
  const ride = useRide();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProps>();

  const [tab, setTab] = useState<'create' | 'discover'>(route.params?.tab === 'discover' ? 'discover' : 'create');
  const [waypoints, setWaypoints] = useState<Waypoint[]>([
    { id: 'wp-start', label: '', type: 'start' },
    { id: 'wp-end',   label: '', type: 'end'   },
  ]);
  const [rideName, setRideName] = useState('');
  const [rideDescription, setRideDescription] = useState('');
  const [rideDate, setRideDate] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [surface, setSurface] = useState('');
  const [speedLimit, setSpeedLimit] = useState(80);
  const [isCommute, setIsCommute] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState<typeof PREDEFINED_ROUTES[0] | null>(null);
  const [showVehiclePicker, setShowVehiclePicker] = useState(false);
  const [showSurfacePicker, setShowSurfacePicker] = useState(false);

  // --- NEW: Map Search State ---
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [activeWpId, setActiveWpId] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [routeStops, setRouteStops] = useState<number[][]>([]);
  const MAPBOX_TOKEN = getPublicMapboxToken();

  const wpRefs = useRef<Record<string, TextInput | null>>({});

  const addWaypoint = () => {
    const newId = `wp-${Date.now()}`;
    setWaypoints(prev => {
      const endIdx = prev.findIndex(w => w.type === 'end');
      const next = [...prev];
      next.splice(endIdx, 0, { id: newId, label: '', type: 'stop' });
      return next;
    });
  };

  const removeWaypoint = (id: string) => setWaypoints(prev => prev.filter(w => w.id !== id));
  const updateWaypoint = (id: string, label: string, coords?: number[]) => {
    setWaypoints(prev => prev.map(w => w.id === id ? { ...w, label, ...(coords ? {coords} : {}) } : w));
  };

  React.useEffect(() => {
    const stops = waypoints.filter(w => w.coords).map(w => w.coords!);
    setRouteStops(stops);
    checkAndFetchRoute(stops);
  }, [waypoints]);

  const applyPredefined = (r: typeof PREDEFINED_ROUTES[0]) => {
    setSelectedRoute(r);
    setWaypoints(r.waypoints.map((label, i) => ({ id: `wp-pre-${i}`, label, type: i === 0 ? 'start' : i === r.waypoints.length - 1 ? 'end' : 'stop' })));
    setRideName(r.name);
    setSurface(r.surface);
    setTab('create');
  };

  const stats = selectedRoute
    ? { distance: selectedRoute.distance, time: selectedRoute.time, waypoints: selectedRoute.waypoints.length }
    : null;

  const startWp = waypoints.find(w => w.type === 'start');
  const endWp = waypoints.find(w => w.type === 'end');

  const fetchSuggestions = async (text: string) => {
    if (text.length < 3) {
      setSuggestions([]);
      return;
    }
    setIsSearching(true);
    try {
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(text)}.json?access_token=${MAPBOX_TOKEN}&autocomplete=true&limit=5`;
      const res = await fetch(url);
      const data = await res.json();
      setSuggestions(data.features || []);
    } catch (e) {
      console.error('Search failed', e);
    } finally {
      setIsSearching(false);
    }
  };

  const handleUseCurrentLocation = async (wpId: string) => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      
      const loc = await Location.getCurrentPositionAsync({});
      const coords = [loc.coords.longitude, loc.coords.latitude];
      
      // Reverse geocode to get a label
      const res = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${coords[0]},${coords[1]}.json?access_token=${MAPBOX_TOKEN}`);
      const data = await res.json();
      const label = data.features?.[0]?.place_name || 'My Location';
      
      updateWaypoint(wpId, label, coords);
      if (wpId === 'wp-start') ride.setStartCoords(coords);
      else if (wpId === 'wp-end') ride.setEndCoords(coords);
    } catch (e) {
      console.error('GPS failed', e);
    }
  };

  const selectSuggestion = (wpId: string, item: any) => {
    const coords = item.geometry.coordinates;
    updateWaypoint(wpId, item.place_name, coords);
    
    if (wpId === 'wp-start') ride.setStartCoords(coords);
    else if (wpId === 'wp-end') ride.setEndCoords(coords);
    
    setSuggestions([]);
    setActiveWpId(null);
  };

  const checkAndFetchRoute = async (coordinates: number[][]) => {
    if (coordinates.length < 2) return;

    // Format: lon,lat;lon,lat;lon,lat
    const coordinateString = coordinates.map(coord => `${coord[0]},${coord[1]}`).join(';');
    
    try {
      const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${coordinateString}?geometries=geojson&access_token=${MAPBOX_TOKEN}`;
      const res = await fetch(url);
      const data = await res.json();
      
      if (data.routes && data.routes.length > 0) {
        // Sets one continuous line for the entire journey
        ride.setRouteGeoJSON({
          type: 'Feature',
          geometry: data.routes[0].geometry,
          properties: {},
        });
      }
    } catch (error) {
      console.error(`🚨 Error fetching route:`, error);
    }
  };

  const handleCreate = async () => {
    Alert.alert("Debug", "Button Tap Registered!");
    console.log("🟢 CREATE RIDE BUTTON PRESSED!");
    console.log("📍 Start Coords:", ride.startCoords);
    console.log("📍 End Coords:", ride.endCoords);
    console.log("📝 Ride Name:", rideName);

    if (!rideName.trim()) {
      console.log("❌ Missing Ride Name, stopping.");
      return;
    }
    
    if (!ride.startCoords || !ride.endCoords) {
      console.log("❌ Missing coordinates, stopping early.");
      alert("Please select a valid start and destination from the suggestions.");
      return;
    }

    setLoading(true);
    try {
      if (!auth.user) {
        throw new Error('Not authenticated');
      }

      const waypointsPayload = waypoints
        .filter(w => w.label.trim().length > 0)
        .map(w => ({ type: w.type, label: w.label.trim() }));

      console.log("🚀 SENDING PAYLOAD:", {
        name: rideName.trim(),
        speedLimit,
        startCoordinates: ride.startCoords,
        endCoordinates: ride.endCoords,
        waypoints: waypointsPayload,
        routeGeometry: ride.routeGeoJSON ? JSON.stringify(ride.routeGeoJSON) : undefined,
      });

      const res = await apiClient.post('/rides', {
        name: rideName.trim(),
        speedLimit,
        startCoordinates: ride.startCoords,
        endCoordinates: ride.endCoords,
        waypoints: waypointsPayload,
        routeGeometry: ride.routeGeoJSON ? JSON.stringify(ride.routeGeoJSON) : undefined,
      });

      console.log("✅ API RESPONSE:", res.data);

      if (!res.data?.success) {
        const message = getApiErrorMessage(res.data, "Failed to create ride");
        console.log("⚠️ API returned success: false", message);
        alert(message);
        return;
      }

      const r = res.data.data;
      setInviteCode(r.inviteCode);
      ride.setCurrentRide({
        id: r.id,
        name: r.name,
        inviteCode: r.inviteCode,
        speedLimit: r.speedLimit,
        leaderId: r.leaderId,
        status: r.status,
      });
    } catch (err: any) {
      const isNetworkError = !err.response && err.message === 'Network Error';
      const message = isNetworkError
        ? `Could not reach the backend at ${getApiBaseUrl()}.`
        : getApiErrorMessage(err.response?.data, err.message || "Error creating ride");
      console.error("🚨 Error creating ride:", err.response?.data || err.message);
      alert("Error: " + message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ── Success ──
  if (inviteCode) {
    return (
      <SafeAreaView style={styles.safe}>
        <LinearGradient colors={['#1A1A1A', '#0D0D0D']} style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ArrowLeft size={18} color="#A0A0A0" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerTitle}>Ride Created!</Text>
            <Text style={styles.headerSub}>Share the code with your squad</Text>
          </View>
        </LinearGradient>
        <ScrollView contentContainerStyle={{ padding: 24, alignItems: 'center' }}>
          <LinearGradient colors={['#FF6B00', '#FF8C33']} style={styles.successIcon}>
            <Text style={styles.successEmoji}>🗺️</Text>
          </LinearGradient>
          <Text style={styles.successTitle}>{rideName} 🎉</Text>
          <Text style={styles.successSub}>Ready to roll!</Text>

          <View style={styles.codeCard}>
            <Text style={styles.codeLabel}>INVITE CODE</Text>
            <Text style={styles.codeText}>{inviteCode}</Text>
            <TouchableOpacity onPress={handleCopy} style={[styles.copyBtn, copied && styles.copyBtnDone]}>
              {copied ? <Check size={14} color="#2E7D32" /> : <Copy size={14} color="#A0A0A0" />}
              <Text style={[styles.copyText, copied && { color: '#2E7D32' }]}>{copied ? 'Copied!' : 'Copy Code'}</Text>
            </TouchableOpacity>
          </View>

          {[
            { label: 'Route', value: startWp?.label && endWp?.label ? `${startWp.label} → ${endWp.label}` : rideName },
            { label: 'Speed Limit', value: `${speedLimit} km/h` },
            { label: 'Vehicle', value: vehicle || '—' },
            { label: 'Surface', value: surface || '—' },
            { label: 'Your Role', value: 'Leader 👑' },
          ].map(item => (
            <View key={item.label} style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{item.label}</Text>
              <Text style={styles.summaryValue} numberOfLines={1}>{item.value}</Text>
            </View>
          ))}

          <TouchableOpacity onPress={() => navigation.navigate('Map')} activeOpacity={0.85} style={{ width: '100%', marginTop: 8 }}>
            <LinearGradient colors={['#FF6B00', '#FF8C33']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.bigBtn}>
              <Navigation size={18} color="#fff" />
              <Text style={styles.bigBtnText}>Open Map 🗺️</Text>
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header + Tabs */}
      <LinearGradient colors={['#1A1A1A', '#0D0D0D']} style={styles.headerBlock}>
        <View style={[styles.header, { marginBottom: 16 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ArrowLeft size={18} color="#A0A0A0" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerTitle}>Plan a Ride</Text>
            <Text style={styles.headerSub}>Create your group adventure</Text>
          </View>
        </View>
        <View style={styles.tabBar}>
          {(['create', 'discover'] as const).map(t => (
            <TouchableOpacity key={t} onPress={() => setTab(t)} style={[styles.tabBtn, tab === t && styles.tabBtnActive]}>
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {t === 'create' ? 'CREATE ROUTE' : 'DISCOVER'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </LinearGradient>

      <ScrollView style={styles.scroll} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* ── CREATE ROUTE ── */}
        {tab === 'create' && (
          <>
            {/* A/B Routing */}
            <View style={styles.card}>
              <Text style={styles.cardLabel}>A/B ROUTING</Text>
              {waypoints.map((wp, idx) => (
                <View key={wp.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <View style={{ alignItems: 'center' }}>
                    {idx > 0 && <View style={{ width: 1, height: 8, backgroundColor: '#3A3A3A', marginBottom: 2 }} />}
                    <View style={[styles.wpDot, { backgroundColor: wp.type === 'start' ? '#2EC99A' : wp.type === 'end' ? '#FF6B00' : '#3A3A3A' }]}>
                      <Text style={styles.wpLabel}>{wp.type === 'start' ? 'A' : wp.type === 'end' ? 'B' : String(idx)}</Text>
                    </View>
                    {idx < waypoints.length - 1 && <View style={{ width: 1, height: 8, backgroundColor: '#3A3A3A', marginTop: 2 }} />}
                  </View>
                  <TextInput
                    ref={el => { wpRefs.current[wp.id] = el; }}
                    style={[styles.input, { flex: 1, marginBottom: 0 }]}
                    value={wp.label}
                    onFocus={() => setActiveWpId(wp.id)}
                    onBlur={() => {
                       // Delay slightly to allow suggestion clicks to register
                       setTimeout(() => setActiveWpId(null), 200);
                    }}
                    onChangeText={v => {
                      updateWaypoint(wp.id, v);
                      fetchSuggestions(v);
                    }}
                    placeholder={wp.type === 'start' ? 'Start point' : wp.type === 'end' ? 'End point' : `Stop ${idx}`}
                    placeholderTextColor="#5A5A5A"
                    selectionColor="#FF6B00"
                  />
                  {activeWpId === wp.id && (
                    <View style={styles.suggestionsContainer}>
                      {suggestions.length === 0 && !isSearching && (
                        <TouchableOpacity style={styles.suggestionItem} onPress={() => handleUseCurrentLocation(wp.id)}>
                          <MapPin size={14} color="#FF6B00" />
                          <Text style={styles.suggestionText}>Use Current Location</Text>
                        </TouchableOpacity>
                      )}
                      {suggestions.map((item, i) => (
                        <TouchableOpacity key={item.id} style={styles.suggestionItem} onPress={() => selectSuggestion(wp.id, item)}>
                          <Navigation size={14} color="#A0A0A0" />
                          <Text style={styles.suggestionText} numberOfLines={1}>{item.place_name}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                  {wp.type === 'stop' && (
                    <TouchableOpacity onPress={() => removeWaypoint(wp.id)} style={styles.removeBtn}>
                      <X size={14} color="#A0A0A0" />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
              <TouchableOpacity onPress={addWaypoint} style={styles.addPointBtn}>
                <Plus size={15} color="#FF6B00" />
                <Text style={{ color: '#FF6B00', fontSize: 13, fontWeight: '600' }}>Add Point</Text>
              </TouchableOpacity>

              {stats && (
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <MapPin size={13} color="#FF6B00" />
                      <Text style={styles.statVal}>{stats.distance}</Text>
                    </View>
                    <Text style={styles.statLabel}>DISTANCE</Text>
                  </View>
                  <View style={{ width: 1, backgroundColor: '#3A3A3A' }} />
                  <View style={styles.statItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Clock size={13} color="#FF6B00" />
                      <Text style={styles.statVal}>{stats.time}</Text>
                    </View>
                    <Text style={styles.statLabel}>EST. TIME</Text>
                  </View>
                  <View style={{ width: 1, backgroundColor: '#3A3A3A' }} />
                  <View style={styles.statItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Navigation size={13} color="#FF6B00" />
                      <Text style={styles.statVal}>{stats.waypoints}</Text>
                    </View>
                    <Text style={styles.statLabel}>WAYPOINTS</Text>
                  </View>
                </View>
              )}
            </View>

            {/* ── Inline Route Preview Map ── */}
            {routeStops.length >= 2 && (
              <View style={styles.routePreviewCard}>
                <Text style={styles.routePreviewLabel}>ROUTE PREVIEW</Text>
                <View style={styles.routePreviewMap}>
                  <MapboxGL.MapView
                    style={{ flex: 1 }}
                    styleURL={MapboxGL.StyleURL.Dark}
                    scrollEnabled={false}
                    zoomEnabled={false}
                    rotateEnabled={false}
                    pitchEnabled={false}
                    attributionEnabled={false}
                    logoEnabled={false}
                  >
                    <MapboxGL.Camera
                      bounds={{
                        ne: [
                          Math.max(...routeStops.map(s => s[0])) + 0.05,
                          Math.max(...routeStops.map(s => s[1])) + 0.05,
                        ],
                        sw: [
                          Math.min(...routeStops.map(s => s[0])) - 0.05,
                          Math.min(...routeStops.map(s => s[1])) - 0.05,
                        ],
                        paddingTop: 32,
                        paddingBottom: 32,
                        paddingLeft: 32,
                        paddingRight: 32,
                      }}
                      animationMode="none"
                    />

                    {ride.routeGeoJSON && (
                      <MapboxGL.ShapeSource id="previewRouteSource" shape={ride.routeGeoJSON}>
                        <MapboxGL.LineLayer
                          id="previewRouteLine"
                          style={{
                            lineColor: '#FF6B00',
                            lineWidth: 5,
                            lineCap: 'round',
                            lineJoin: 'round',
                          }}
                        />
                      </MapboxGL.ShapeSource>
                    )}

                    <MapboxGL.ShapeSource
                      id="previewRouteStops"
                      shape={{
                        type: 'FeatureCollection',
                        features: routeStops.map((coord, index) => {
                          const isStart = index === 0;
                          const isEnd = index === routeStops.length - 1;

                          return {
                            type: 'Feature',
                            geometry: { type: 'Point', coordinates: coord },
                            properties: {
                              color: isStart ? '#2EC99A' : isEnd ? '#FF6B00' : '#FFC107',
                              label: isStart ? 'A' : isEnd ? 'B' : String(index + 1),
                            },
                          };
                        }),
                      }}
                    >
                      <MapboxGL.CircleLayer
                        id="previewRouteStopsCircle"
                        style={{
                          circleRadius: 14,
                          circleColor: ['get', 'color'],
                          circleStrokeColor: '#FFFFFF',
                          circleStrokeWidth: 2,
                        }}
                      />
                      <MapboxGL.SymbolLayer
                        id="previewRouteStopsLabel"
                        style={{
                          textField: ['get', 'label'],
                          textSize: 12,
                          textColor: '#FFFFFF',
                          textAllowOverlap: true,
                          textIgnorePlacement: true,
                          textAnchor: 'center',
                        }}
                      />
                    </MapboxGL.ShapeSource>
                  </MapboxGL.MapView>

                  {/* Legend overlay */}
                  <View style={styles.routePreviewLegend}>
                    <View style={styles.legendDotStart} />
                    <Text style={styles.legendText} numberOfLines={1}>
                      {waypoints.find(w => w.type === 'start')?.label?.split(',')[0] || 'Start'}
                    </Text>
                    <Text style={{ color: '#5A5A5A', marginHorizontal: 6 }}>→</Text>
                    <View style={styles.legendDotEnd} />
                    <Text style={styles.legendText} numberOfLines={1}>
                      {waypoints.find(w => w.type === 'end')?.label?.split(',')[0] || 'End'}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Quick Routes */}
            <Text style={styles.sectionLabel}>QUICK ROUTES</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
              {PREDEFINED_ROUTES.slice(0, 4).map(r => (
                <TouchableOpacity
                  key={r.id}
                  onPress={() => applyPredefined(r)}
                  style={[styles.routeQuickCard, selectedRoute?.id === r.id && styles.routeQuickCardActive]}
                  activeOpacity={0.8}
                >
                  <RouteMiniMap path={r.svgPath} />
                  <Text style={styles.quickRouteName} numberOfLines={1}>{r.name}</Text>
                  <Text style={styles.quickRouteStat}>{r.distance} · {r.time}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Ride Details */}
            <View style={styles.card}>
              <Text style={styles.cardLabel}>RIDE DETAILS</Text>
              <Text style={styles.fieldLabel}>Ride Name *</Text>
              <TextInput style={styles.input} value={rideName} onChangeText={setRideName} placeholder="e.g. Mumbai → Pune Express" placeholderTextColor="#5A5A5A" selectionColor="#FF6B00" />
              <Text style={styles.fieldLabel}>Description</Text>
              <TextInput style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]} value={rideDescription} onChangeText={setRideDescription} placeholder="Share more about your ride..." placeholderTextColor="#5A5A5A" multiline selectionColor="#FF6B00" />
              <Text style={styles.fieldLabel}>Ride Date *</Text>
              <TextInput style={styles.input} value={rideDate} onChangeText={setRideDate} placeholder="DD/MM/YYYY" placeholderTextColor="#5A5A5A" keyboardType="numbers-and-punctuation" selectionColor="#FF6B00" />
            </View>

            {/* Vehicle & Surface */}
            <View style={styles.card}>
              <Text style={styles.cardLabel}>DETAILS</Text>
              <Text style={styles.fieldLabel}>Vehicle</Text>
              <TouchableOpacity onPress={() => setShowVehiclePicker(v => !v)} style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                <Text style={{ color: vehicle ? '#FFF' : '#5A5A5A', fontSize: 14 }}>{vehicle || 'Vehicle'}</Text>
                <ChevronRight size={14} color="#5A5A5A" style={{ transform: [{ rotate: '90deg' }] }} />
              </TouchableOpacity>
              {showVehiclePicker && (
                <View style={styles.pickerList}>
                  {VEHICLES.map(v => (
                    <TouchableOpacity key={v} onPress={() => { setVehicle(v); setShowVehiclePicker(false); }} style={styles.pickerItem}>
                      <Text style={[styles.pickerText, vehicle === v && { color: '#FF6B00' }]}>{v}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <Text style={styles.fieldLabel}>Surface</Text>
              <TouchableOpacity onPress={() => setShowSurfacePicker(v => !v)} style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                <Text style={{ color: surface ? '#FFF' : '#5A5A5A', fontSize: 14 }}>{surface || 'Surface'}</Text>
                <ChevronRight size={14} color="#5A5A5A" style={{ transform: [{ rotate: '90deg' }] }} />
              </TouchableOpacity>
              {showSurfacePicker && (
                <View style={styles.pickerList}>
                  {SURFACES.map(s => (
                    <TouchableOpacity key={s} onPress={() => { setSurface(s); setShowSurfacePicker(false); }} style={styles.pickerItem}>
                      <Text style={[styles.pickerText, surface === s && { color: '#FF6B00' }]}>{s}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            {/* Speed Limit */}
            <View style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <Text style={styles.cardLabel}>SPEED LIMIT</Text>
                <View style={[styles.speedBadge, speedLimit > 100 && styles.speedBadgeRed]}>
                  <Text style={[styles.speedBadgeText, speedLimit > 100 && { color: '#E53935' }]}>{speedLimit} km/h</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[60, 70, 80, 90, 100].map(v => (
                  <TouchableOpacity key={v} onPress={() => setSpeedLimit(v)} style={[styles.speedChip, speedLimit === v && styles.speedChipActive]}>
                    <Text style={[styles.speedChipText, speedLimit === v && { color: '#fff' }]}>{v}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                <Text style={{ color: '#5A5A5A', fontSize: 11 }}>40 km/h</Text>
                <Text style={{ color: '#5A5A5A', fontSize: 11 }}>120 km/h</Text>
              </View>
            </View>

            {/* Visibility */}
            <View style={styles.card}>
              <Text style={styles.cardLabel}>VISIBILITY</Text>
              <View style={styles.toggleRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Zap size={15} color="#A0A0A0" />
                  <View>
                    <Text style={styles.toggleLabel}>Commute</Text>
                    <Text style={styles.toggleSub}>Mark as a commute route</Text>
                  </View>
                </View>
                <Switch value={isCommute} onValueChange={setIsCommute} trackColor={{ false: '#3A3A3A', true: '#FF6B00' }} thumbColor="#fff" />
              </View>
              <View style={{ height: 1, backgroundColor: '#242424', marginVertical: 10 }} />
              <View style={styles.toggleRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Lock size={15} color="#A0A0A0" />
                  <View>
                    <Text style={styles.toggleLabel}>Private</Text>
                    <Text style={styles.toggleSub}>Only invited riders can join</Text>
                  </View>
                </View>
                <Switch value={isPrivate} onValueChange={setIsPrivate} trackColor={{ false: '#3A3A3A', true: '#FF6B00' }} thumbColor="#fff" />
              </View>
            </View>

            <TouchableOpacity onPress={handleCreate} activeOpacity={0.85}>
              <LinearGradient
                colors={loading ? ['#3D2000','#3D2000'] : ['#FF6B00','#FF8C33']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={styles.bigBtn}
              >
                {loading ? <ActivityIndicator color="#fff" /> : (
                  <>
                    <Text style={styles.bigBtnEmoji}>🧭</Text>
                    <Text style={styles.bigBtnText}>Create Ride</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </>
        )}

        {/* ── DISCOVER ── */}
        {tab === 'discover' && (
          <>
            <Text style={{ color: '#A0A0A0', fontSize: 13, marginBottom: 16 }}>Your past rides — ride again with one tap</Text>
            {PREDEFINED_ROUTES.map(r => (
              <View key={r.id} style={styles.discoverCard}>
                <View style={{ height: 90, overflow: 'hidden', borderRadius: 12 }}>
                  <Svg width="100%" height={90} viewBox="0 0 360 90">
                    <Rect width="360" height="90" fill="#141414" />
                    {[20, 45, 70].map(y => <Line key={y} x1="0" y1={y} x2="360" y2={y} stroke="#1E1E1E" strokeWidth="1" />)}
                    <Path d={r.svgPath} fill="none" stroke="#FF6B00" strokeWidth="4" strokeLinecap="round" opacity={0.2} />
                    <Path d={r.svgPath} fill="none" stroke="#FF6B00" strokeWidth="2.5" strokeLinecap="round" />
                  </Svg>
                </View>
                <View style={{ padding: 14 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.discoverName}>{r.name}</Text>
                      <Text style={{ color: '#5A5A5A', fontSize: 11, marginTop: 2 }}>Last ridden: {'Apr 2026'}</Text>
                    </View>
                    <View style={styles.surfaceBadge}>
                      <Text style={styles.surfaceBadgeText}>{r.surface}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 14, marginBottom: 12, flexWrap: 'wrap' }}>
                    {[
                      { icon: <MapPin size={12} color="#FF6B00" />, val: r.distance, accent: true },
                      { icon: <Clock size={12} color="#A0A0A0" />, val: r.time },
                      { icon: <Mountain size={12} color="#A0A0A0" />, val: r.elevation },
                      { icon: <Users size={12} color="#A0A0A0" />, val: `${r.riders} riders` },
                    ].map((s, i) => (
                      <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {s.icon}
                        <Text style={{ color: s.accent ? '#FF6B00' : '#A0A0A0', fontSize: 12, fontWeight: s.accent ? '700' : '400' }}>{s.val}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={{ backgroundColor: '#242424', borderRadius: 10, padding: 10, marginBottom: 12 }}>
                    {r.waypoints.map((wp, i) => (
                      <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: i < r.waypoints.length - 1 ? 6 : 0 }}>
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i === 0 ? '#2EC99A' : i === r.waypoints.length - 1 ? '#FF6B00' : '#5A5A5A' }} />
                        <Text style={{ color: i === r.waypoints.length - 1 ? '#FF6B00' : '#A0A0A0', fontSize: 12 }}>{wp}</Text>
                      </View>
                    ))}
                  </View>
                  <TouchableOpacity onPress={() => applyPredefined(r)} activeOpacity={0.85}>
                    <LinearGradient colors={['#FF6B00', '#FF8C33']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.bigBtn, { paddingVertical: 11 }]}>
                      <RotateCcw size={15} color="#fff" />
                      <Text style={styles.bigBtnText}>Ride Again</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:             { flex: 1, backgroundColor: '#0D0D0D' },
  headerBlock:      { paddingTop: 20, paddingHorizontal: 24, paddingBottom: 0 },
  header:           { flexDirection: 'row', alignItems: 'center', gap: 14 },
  backBtn:          { backgroundColor: '#242424', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 10, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle:      { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  headerSub:        { color: '#A0A0A0', fontSize: 12 },
  tabBar:           { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#2C2C2C' },
  tabBtn:           { flex: 1, paddingVertical: 10, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  tabBtnActive:     { borderBottomColor: '#FF6B00' },
  tabText:          { color: '#5A5A5A', fontSize: 13, fontWeight: '700', letterSpacing: 0.6 },
  tabTextActive:    { color: '#FF6B00' },
  scroll:           { flex: 1 },
  card:             { backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 16, padding: 16, marginBottom: 14 },
  cardLabel:        { color: '#5A5A5A', fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginBottom: 14 },
  fieldLabel:       { color: '#A0A0A0', fontSize: 12, fontWeight: '500', marginBottom: 6 },
  input:            { backgroundColor: '#242424', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 10, color: '#FFF', fontSize: 14, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 12 },
  wpDot:            { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  wpLabel:          { color: '#fff', fontSize: 11, fontWeight: '900' },
  removeBtn:        { backgroundColor: '#242424', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 8, width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  addPointBtn:      { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 6, paddingLeft: 36 },
  statsRow:         { marginTop: 14, padding: 12, backgroundColor: '#242424', borderRadius: 12, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  statItem:         { alignItems: 'center', gap: 3 },
  statVal:          { color: '#FF6B00', fontSize: 14, fontWeight: '800' },
  statLabel:        { color: '#5A5A5A', fontSize: 10, fontWeight: '600', letterSpacing: 0.4 },
  sectionLabel:     { color: '#5A5A5A', fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginBottom: 10 },
  routeQuickCard:   { width: 160, backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 14, padding: 12, marginRight: 10 },
  routeQuickCardActive: { borderColor: '#FF6B00', backgroundColor: 'rgba(255,107,0,0.08)' },
  quickRouteName:   { color: '#FFF', fontSize: 12, fontWeight: '700', marginTop: 8, marginBottom: 3 },
  quickRouteStat:   { color: '#A0A0A0', fontSize: 11 },
  pickerList:       { backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 10, marginTop: -8, marginBottom: 12, overflow: 'hidden' },
  pickerItem:       { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#242424' },
  pickerText:       { color: '#A0A0A0', fontSize: 14 },
  speedBadge:       { backgroundColor: 'rgba(255,107,0,0.15)', borderWidth: 1, borderColor: '#FF6B00', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  speedBadgeRed:    { backgroundColor: 'rgba(229,57,53,0.2)', borderColor: '#E53935' },
  speedBadgeText:   { color: '#FF6B00', fontSize: 14, fontWeight: '700' },
  speedChip:        { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: '#242424', borderWidth: 1, borderColor: '#2C2C2C' },
  speedChipActive:  { backgroundColor: '#FF6B00', borderColor: '#FF6B00' },
  speedChipText:    { color: '#A0A0A0', fontSize: 13, fontWeight: '600' },
  toggleRow:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggleLabel:      { color: '#FFF', fontSize: 14, fontWeight: '600' },
  toggleSub:        { color: '#5A5A5A', fontSize: 11 },
  bigBtn:           { borderRadius: 30, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  bigBtnEmoji:      { fontSize: 18, lineHeight: 20 },
  bigBtnText:       { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  successIcon:      { width: 80, height: 80, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 16, shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 10 },
  successEmoji:     { fontSize: 36, lineHeight: 40 },
  successTitle:     { color: '#FFF', fontSize: 22, fontWeight: '800', textAlign: 'center', marginBottom: 4 },
  successSub:       { color: '#A0A0A0', fontSize: 13, textAlign: 'center', marginBottom: 24 },
  codeCard:         { backgroundColor: '#1A1A1A', borderWidth: 2, borderColor: '#FF6B00', borderRadius: 20, padding: 24, alignItems: 'center', width: '100%', marginBottom: 14 },
  codeLabel:        { color: '#A0A0A0', fontSize: 11, fontWeight: '600', letterSpacing: 1.5, marginBottom: 8 },
  codeText:         { color: '#FF6B00', fontSize: 36, fontWeight: '900', letterSpacing: 8, marginBottom: 14 },
  copyBtn:          { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#242424', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 20, paddingHorizontal: 20, paddingVertical: 8 },
  copyBtnDone:      { backgroundColor: 'rgba(46,125,50,0.2)', borderColor: '#2E7D32' },
  copyText:         { color: '#A0A0A0', fontSize: 13, fontWeight: '600' },
  summaryRow:       { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#242424', width: '100%' },
  summaryLabel:     { color: '#A0A0A0', fontSize: 13 },
  summaryValue:     { color: '#FFF', fontSize: 13, fontWeight: '600', maxWidth: '55%', textAlign: 'right' },
  discoverCard:     { backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 16, marginBottom: 14, overflow: 'hidden' },
  discoverName:     { color: '#FFF', fontSize: 15, fontWeight: '700' },
  surfaceBadge:     { backgroundColor: 'rgba(255,107,0,0.1)', borderWidth: 1, borderColor: 'rgba(255,107,0,0.3)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  surfaceBadgeText: { color: '#FF6B00', fontSize: 11, fontWeight: '700' },
  suggestionsContainer: {
    position: 'absolute',
    top: 48,
    left: 36,
    right: 0,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    zIndex: 1000,
    elevation: 5,
    overflow: 'hidden',
  },
  suggestionItem: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
  },
  suggestionText: {
    color: '#E0E0E0',
    fontSize: 13,
  },

  // ── Route Preview Map ──
  routePreviewCard: {
    marginBottom: 14,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,107,0,0.3)',
    backgroundColor: '#1A1A1A',
  },
  routePreviewLabel: {
    color: '#5A5A5A',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  routePreviewMap: {
    height: 200,
    overflow: 'hidden',
  },
  routePreviewLegend: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    backgroundColor: 'rgba(13,13,13,0.85)',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDotStart: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2EC99A',
    marginRight: 6,
  },
  legendDotEnd: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FF6B00',
    marginRight: 6,
  },
  legendText: {
    color: '#E0E0E0',
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  markerWrap:       { alignItems: 'center', justifyContent: 'center' },
  markerPin:        {
    minWidth: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  markerPinText:    { color: '#0D0D0D', fontSize: 13, fontWeight: '800' },
  previewStartDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#2EC99A',
    borderWidth: 2,
    borderColor: '#fff',
  },
  previewEndDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FF6B00',
    borderWidth: 2,
    borderColor: '#fff',
  },
});
