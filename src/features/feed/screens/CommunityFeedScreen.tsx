import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  FlatList, 
  Image, 
  TouchableOpacity, 
  StyleSheet, 
  ActivityIndicator,
  RefreshControl 
} from 'react-native';
import { apiClient } from '../../../api/rest/client';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

export interface RideStory {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  description: string;
  distanceKm: number;
  durationStr: string;
  staticMapImageUrl: string;
  routeGeoJson: string; // Serialized string
  createdAt: string;
}

export const CommunityFeedScreen = () => {
  const navigation = useNavigation<any>();
  const [stories, setStories] = useState<RideStory[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const fetchFeed = async (pageNum: number, refresh = false) => {
    if (!hasMore && !refresh) return;
    
    refresh ? setIsRefreshing(true) : setIsLoading(true);
    try {
      const response = await apiClient.get('/stories/feed', { params: { page: pageNum, size: 10 } });
      if (response.status === 200) {
        const data = response.data;
        const newStories = data.content as RideStory[];
        
        if (refresh) {
          setStories(newStories);
        } else {
          setStories(prev => [...prev, ...newStories]);
        }
        
        setHasMore(!data.last);
        setPage(pageNum);
      }
    } catch (error) {
      console.error('[FEED] Failed to fetch stories', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchFeed(0, true);
  }, []);

  const handleRefresh = useCallback(() => {
    setHasMore(true);
    fetchFeed(0, true);
  }, []);

  const handleEndReached = () => {
    if (!isLoading && hasMore) {
      fetchFeed(page + 1);
    }
  };

  const renderItem = ({ item }: { item: RideStory }) => {
    return (
      <TouchableOpacity 
        style={styles.card}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('RideDetail', { ride: item })}
      >
        {/* CRITICAL PERFORMANCE RULE: Do NOT use Mapbox here to prevent GPU OOM crashes. */}
        <View style={styles.mapPreviewContainer}>
          <Image 
            source={{ uri: item.staticMapImageUrl }} 
            style={styles.mapPreviewImage} 
            resizeMode="cover" 
          />
        </View>

        <View style={styles.cardContent}>
          <Text style={styles.title}>{item.title || 'Untitled Ride'}</Text>
          <Text style={styles.author}>by {item.authorName}</Text>
          
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{item.distanceKm?.toFixed(1)} km</Text>
              <Text style={styles.statLabel}>Distance</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{item.durationStr}</Text>
              <Text style={styles.statLabel}>Time</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <Text style={styles.header}>Community Feed</Text>
      
      <FlatList
        data={stories}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl 
            refreshing={isRefreshing} 
            onRefresh={handleRefresh}
            tintColor="#F97316"
          />
        }
        ListFooterComponent={
          isLoading ? <ActivityIndicator size="large" color="#F97316" style={{ margin: 20 }} /> : null
        }
        ListEmptyComponent={
          !isLoading && !isRefreshing ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No rides found. Be the first to publish one!</Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  header: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    letterSpacing: 0.5,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  card: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    marginBottom: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2C2C2C',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  mapPreviewContainer: {
    height: 200,
    width: '100%',
    backgroundColor: '#2C2C2C', // fallback color
  },
  mapPreviewImage: {
    width: '100%',
    height: '100%',
  },
  cardContent: {
    padding: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  author: {
    fontSize: 14,
    color: '#AAAAAA',
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 32,
  },
  statBox: {
    alignItems: 'flex-start',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 12,
    color: '#888888',
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: '#888',
    fontSize: 16,
    textAlign: 'center',
  }
});
