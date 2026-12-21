import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Mapbox from '@rnmapbox/maps';
import bbox from '@turf/bbox';
import { RideStory } from './CommunityFeedScreen';

export const RideDetailScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  
  const { ride } = route.params as { ride: RideStory };

  // Parse the geojson back into an object
  const routeSnapshot = useMemo(() => {
    try {
      if (ride.routeGeoJson) {
        return typeof ride.routeGeoJson === 'string' 
          ? JSON.parse(ride.routeGeoJson) 
          : ride.routeGeoJson;
      }
    } catch (e) {
      console.warn("Failed to parse routeGeoJson", e);
    }
    return null;
  }, [ride.routeGeoJson]);

  // Calculate bounds to perfectly frame the route
  const routeBbox = useMemo(() => {
    if (routeSnapshot) {
      try {
        return bbox(routeSnapshot);
      } catch (e) {
        console.warn("Failed to calculate bbox", e);
      }
    }
    return null;
  }, [routeSnapshot]);

  const handleReRide = () => {
    // Navigate back to the main map map screen and inject this route
    navigation.navigate('Map', { injectedRoute: routeSnapshot });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* TOP HALF: Interactive Map */}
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
            <Mapbox.ShapeSource id="detailRouteSource" shape={routeSnapshot}>
              <Mapbox.LineLayer
                id="detailRouteLine"
                style={{
                  lineColor: '#F97316',
                  lineWidth: 4,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
              />
            </Mapbox.ShapeSource>
          </Mapbox.MapView>
        ) : (
          <View style={styles.noMapPlaceholder}>
            <Text style={styles.noMapText}>Map Data Unavailable</Text>
          </View>
        )}
      </View>

      {/* BOTTOM HALF: Details */}
      <View style={styles.detailsContainer}>
        <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>
          <Text style={styles.title}>{ride.title || 'Untitled Ride'}</Text>
          <Text style={styles.author}>Ridden by {ride.authorName}</Text>
          
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{ride.distanceKm?.toFixed(1)} km</Text>
              <Text style={styles.statLabel}>Total Distance</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{ride.durationStr}</Text>
              <Text style={styles.statLabel}>Moving Time</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{new Date(ride.createdAt).toLocaleDateString()}</Text>
              <Text style={styles.statLabel}>Date</Text>
            </View>
          </View>

          {ride.description ? (
            <Text style={styles.description}>{ride.description}</Text>
          ) : null}
        </ScrollView>
      </View>

      {/* CALL TO ACTION: Sticky Bottom Button */}
      <View style={styles.buttonWrapper}>
        <TouchableOpacity style={styles.ctaButton} onPress={handleReRide}>
          <Text style={styles.ctaButtonText}>🛣️ Re-Ride This Route</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  mapContainer: {
    flex: 1, // takes upper half implicitly if detailsContainer is flex 1
    minHeight: 250,
    backgroundColor: '#1E1E1E',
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
  detailsContainer: {
    flex: 1, // takes lower half
    backgroundColor: '#121212',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20, // overlapping effect
    paddingTop: 24,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  author: {
    fontSize: 16,
    color: '#F97316',
    fontWeight: '600',
    marginBottom: 24,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  statBox: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#888',
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  description: {
    fontSize: 16,
    color: '#DDDDDD',
    lineHeight: 24,
  },
  buttonWrapper: {
    padding: 20,
    backgroundColor: '#121212', // Ensure it covers content during scroll
    borderTopWidth: 1,
    borderTopColor: '#2C2C2C',
  },
  ctaButton: {
    backgroundColor: '#F97316',
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  ctaButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  }
});
