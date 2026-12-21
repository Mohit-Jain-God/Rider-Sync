import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapboxGL from '../../../utils/MapboxConfig';

type Props = {
  coordinate: [number, number] | null;
  emoji?: string;
};

export function SelfEmojiMarker({ coordinate, emoji = '📍' }: Props) {
  if (!coordinate) return null;

  return (
    <MapboxGL.PointAnnotation id="self-emoji-marker" coordinate={coordinate}>
      <View style={styles.wrap}>
        <View style={styles.badge}>
          <Text style={styles.emoji}>{emoji}</Text>
        </View>
      </View>
    </MapboxGL.PointAnnotation>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FF6B00',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  emoji: {
    fontSize: 14,
    lineHeight: 16,
  },
});
