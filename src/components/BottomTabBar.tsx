import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Newspaper, Users, Map, User, HelpCircle } from 'lucide-react-native';

const TABS = [
  { id: 'feed',    label: 'Feed',    Icon: Newspaper,  route: 'Feed'    },
  { id: 'rides',   label: 'Participate', Icon: Users,  route: 'Home'    },
  { id: 'map',     label: 'Map',     Icon: Map,        route: 'Map'     },
  { id: 'profile', label: 'Profile', Icon: User,       route: 'Profile' },
  { id: 'help',    label: 'Help',    Icon: HelpCircle, route: 'Help'    },
];

export function BottomTabBar() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom || 8 }]}>
      {TABS.map(tab => {
        const isActive = route.name === tab.route;
        return (
          <TouchableOpacity
            key={tab.id}
            onPress={() => navigation.navigate(tab.route)}
            style={styles.tab}
            activeOpacity={0.7}
          >
            <tab.Icon size={22} color={isActive ? '#FF6B00' : '#5A5A5A'} />
            <Text style={[styles.label, isActive && styles.labelActive]} numberOfLines={1}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#0D0D0D',
    borderTopWidth: 0.5,
    borderTopColor: '#2C2C2C',
    paddingTop: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  label: {
    fontSize: 9,
    fontWeight: '500',
    letterSpacing: 0.3,
    color: '#5A5A5A',
    marginTop: 2,
  },
  labelActive: {
    color: '#FF6B00',
  },
});
