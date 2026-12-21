import React, { useState } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet, 
  KeyboardAvoidingView, 
  Platform, 
  ScrollView 
} from 'react-native';
import Mapbox from '@rnmapbox/maps';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import bbox from '@turf/bbox';

export const RideSummaryScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  // Extract params
  const { stats } = route.params || {};
  const distanceKm = stats?.distanceKm || 0;
  const duration = stats?.duration || 0; // Assuming seconds
  const routeSnapshot = stats?.routeSnapshot || null;

  // State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  // Format Helpers
  const formatDuration = (seconds: number) => {
    if (!seconds) return '0m 0s';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m ${s}s`;
  };

  const avgSpeed = duration > 0 ? (distanceKm / (duration / 3600)).toFixed(1) : '0.0';

  let routeBbox = null;
  try {
    if (routeSnapshot) {
      routeBbox = bbox(routeSnapshot);
    }
  } catch (e) {
    console.warn("Could not calculate bounding box for routeSnapshot", e);
  }

  const handlePublish = () => {
    console.log('Publishing Ride Story:', {
      title,
      description,
      stats: {
        distanceKm,
        duration,
        avgSpeed
      },
      routeSnapshot
    });
    // Navigate to Feed screen as requested
    navigation.navigate('Feed');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView 
        style={styles.keyboardView} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>
          
          {/* TOP SECTION: Map Preview */}
          <View style={styles.mapContainer}>
            {routeSnapshot ? (
              <Mapbox.MapView
                style={styles.map}
                pitchEnabled={false}
                scrollEnabled={false}
                zoomEnabled={false}
                rotateEnabled={false}
                logoEnabled={false}
                attributionEnabled={false}
                scaleBarEnabled={false}
              >
                {routeBbox && (
                  <Mapbox.Camera
                    bounds={{
                      ne: [routeBbox[2], routeBbox[3]],
                      sw: [routeBbox[0], routeBbox[1]],
                      paddingLeft: 40,
                      paddingRight: 40,
                      paddingTop: 40,
                      paddingBottom: 40,
                    }}
                    animationDuration={0}
                  />
                )}
                <Mapbox.ShapeSource id="routeSource" shape={routeSnapshot}>
                  <Mapbox.LineLayer
                    id="routeLine"
                    style={{
                      lineColor: '#F97316', // Match brand orange
                      lineWidth: 4,
                      lineCap: 'round',
                      lineJoin: 'round',
                    }}
                  />
                </Mapbox.ShapeSource>
              </Mapbox.MapView>
            ) : (
              <View style={styles.noMapPlaceholder}>
                <Text style={styles.noMapText}>No Route Data Available</Text>
              </View>
            )}
          </View>

          {/* MIDDLE SECTION: Stats */}
          <View style={styles.statsContainer}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{distanceKm.toFixed(1)}</Text>
              <Text style={styles.statLabel}>Distance (km)</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{formatDuration(duration)}</Text>
              <Text style={styles.statLabel}>Time</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{avgSpeed}</Text>
              <Text style={styles.statLabel}>Avg Speed (km/h)</Text>
            </View>
          </View>

          {/* BOTTOM SECTION: Publishing */}
          <View style={styles.formContainer}>
            <Text style={styles.sectionTitle}>Share Your Ride</Text>
            <TextInput
              style={styles.input}
              placeholder="Story Title (e.g., Morning Twisties)"
              placeholderTextColor="#888"
              value={title}
              onChangeText={setTitle}
            />
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="How was the ride? Safety notes, vibes..."
              placeholderTextColor="#888"
              value={description}
              onChangeText={setDescription}
              multiline
              textAlignVertical="top"
            />

            <View style={styles.buttonWrapper}>
              <TouchableOpacity style={styles.publishButton} onPress={handlePublish}>
                <Text style={styles.publishButtonText}>Publish Ride Story</Text>
              </TouchableOpacity>
            </View>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  mapContainer: {
    height: 250,
    backgroundColor: '#1E1E1E',
    overflow: 'hidden',
  },
  map: {
    flex: 1,
  },
  noMapPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noMapText: {
    color: '#888',
    fontSize: 16,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 24,
    backgroundColor: '#1E1E1E',
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2C',
  },
  statBox: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  statLabel: {
    fontSize: 12,
    color: '#AAAAAA',
    textTransform: 'uppercase',
    fontWeight: '600',
    letterSpacing: 1,
  },
  formContainer: {
    padding: 24,
    flex: 1,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 20,
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: '#1E1E1E',
    color: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  textArea: {
    height: 120,
  },
  buttonWrapper: {
    marginTop: 'auto',
    paddingTop: 20,
  },
  publishButton: {
    backgroundColor: '#F97316',
    borderRadius: 12,
    paddingVertical: 18,
    alignItems: 'center',
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  publishButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
});
