import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, MessageCircle, Share2, MapPin, Clock, Users, Zap } from 'lucide-react-native';
import { MOCK_FEED, MOCK_CHALLENGES } from '../utils/mockData';
import { BottomTabBar } from '../components/BottomTabBar';

export function FeedScreen() {
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const toggleLike = (id: string) => setLiked(prev => ({ ...prev, [id]: !prev[id] }));

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <LinearGradient colors={['#1A1A1A', '#0D0D0D']} style={styles.header}>
        <Text style={styles.title}>Ride Feed</Text>
        <Text style={styles.sub}>Latest from your riding community</Text>
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>

        {/* Challenges */}
        <View style={{ padding: 16, paddingBottom: 0 }}>
          <View style={styles.challengeWrap}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Zap size={16} color="#FF6B00" />
              <Text style={{ color: '#FFF', fontSize: 14, fontWeight: '700' }}>Active Challenges</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {MOCK_CHALLENGES.map(c => (
                <View key={c.id} style={styles.challengeCard}>
                  <Text style={styles.challengeTitle}>{c.title}</Text>
                  <View style={styles.progressBg}>
                    <View style={[styles.progressFill, { width: `${(c.progress / c.goal) * 100}%` as any, backgroundColor: c.color }]} />
                  </View>
                  <Text style={styles.challengeStat}>{c.progress} / {c.goal} {c.unit}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>

        {/* Posts */}
        <View style={{ padding: 16, gap: 16 }}>
          {MOCK_FEED.map(post => (
            <View key={post.id} style={styles.postCard}>
              {/* User row */}
              <View style={styles.userRow}>
                <View style={[styles.avatar, { backgroundColor: post.user.color }]}>
                  <Text style={styles.avatarText}>{post.user.initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.userName}>{post.user.name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <Clock size={10} color="#A0A0A0" />
                    <Text style={styles.postDate}>{post.date}</Text>
                  </View>
                </View>
                <View style={styles.ridersBadge}>
                  <Users size={9} color="#FF8C33" />
                  <Text style={styles.ridersText}>{post.riders} riders</Text>
                </View>
              </View>

              {/* Image */}
              <View style={styles.imageWrap}>
                <Image source={{ uri: post.image }} style={styles.postImage} resizeMode="cover" />
                <LinearGradient colors={['transparent', 'rgba(26,26,26,0.85)']} style={styles.imageOverlay}>
                  <Text style={styles.postTitle}>{post.title}</Text>
                  <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <MapPin size={11} color="rgba(255,255,255,0.8)" />
                      <Text style={styles.postStat}>{post.distance}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Clock size={11} color="rgba(255,255,255,0.8)" />
                      <Text style={styles.postStat}>{post.duration}</Text>
                    </View>
                  </View>
                </LinearGradient>
              </View>

              {/* Tags + Actions */}
              <View style={{ padding: 12 }}>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                  {post.tags.map(tag => (
                    <View key={tag} style={styles.tag}>
                      <Text style={styles.tagText}>{tag}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.actionsRow}>
                  <TouchableOpacity onPress={() => toggleLike(post.id)} style={styles.actionBtn}>
                    <Heart size={16} color={liked[post.id] ? '#E53935' : '#5A5A5A'} fill={liked[post.id] ? '#E53935' : 'none'} />
                    <Text style={[styles.actionText, liked[post.id] && { color: '#E53935' }]}>
                      {liked[post.id] ? post.likes + 1 : post.likes}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.actionBtn}>
                    <MessageCircle size={16} color="#5A5A5A" />
                    <Text style={styles.actionText}>{Math.floor(post.likes * 0.3)}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.actionBtn}>
                    <Share2 size={16} color="#5A5A5A" />
                    <Text style={styles.actionText}>Share</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      <BottomTabBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: '#0D0D0D' },
  header:         { paddingTop: 20, paddingHorizontal: 24, paddingBottom: 16 },
  title:          { color: '#FFF', fontSize: 22, fontWeight: '800' },
  sub:            { color: '#A0A0A0', fontSize: 13, marginTop: 4 },
  challengeWrap:  { backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 16, padding: 14 },
  challengeCard:  { backgroundColor: '#242424', borderRadius: 12, padding: 12, width: 140 },
  challengeTitle: { color: '#FFF', fontSize: 12, fontWeight: '600', marginBottom: 8 },
  progressBg:     { backgroundColor: '#1A1A1A', borderRadius: 6, height: 6, marginBottom: 6, overflow: 'hidden' },
  progressFill:   { height: '100%', borderRadius: 6 },
  challengeStat:  { color: '#A0A0A0', fontSize: 11 },
  postCard:       { backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: '#2C2C2C', borderRadius: 18, overflow: 'hidden' },
  userRow:        { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, paddingBottom: 10 },
  avatar:         { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarText:     { color: '#fff', fontSize: 13, fontWeight: '800' },
  userName:       { color: '#FFF', fontSize: 14, fontWeight: '700' },
  postDate:       { color: '#A0A0A0', fontSize: 11 },
  ridersBadge:    { backgroundColor: 'rgba(255,107,0,0.15)', borderWidth: 1, borderColor: 'rgba(255,107,0,0.3)', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', gap: 3 },
  ridersText:     { color: '#FF8C33', fontSize: 11, fontWeight: '600' },
  imageWrap:      { position: 'relative', height: 160 },
  postImage:      { width: '100%', height: '100%' },
  imageOverlay:   { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 14, paddingTop: 40 },
  postTitle:      { color: '#FFF', fontSize: 16, fontWeight: '800' },
  postStat:       { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
  tag:            { backgroundColor: '#242424', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  tagText:        { color: '#FF8C33', fontSize: 11, fontWeight: '600' },
  actionsRow:     { flexDirection: 'row', gap: 16, borderTopWidth: 1, borderTopColor: '#242424', paddingTop: 10 },
  actionBtn:      { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionText:     { color: '#5A5A5A', fontSize: 13 },
});
