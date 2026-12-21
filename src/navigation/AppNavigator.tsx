import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LoginScreen } from '../features/auth/screens/LoginScreen';
import { RegisterScreen } from '../features/auth/screens/RegisterScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { CreateRideScreen } from '../features/ride/screens/CreateRideScreen';
import { JoinRideScreen } from '../features/ride/screens/JoinRideScreen';
import { MapScreen } from '../features/map/screens/MapScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { HelpScreen } from '../screens/HelpScreen';
import { RideSummaryScreen } from '../features/ride/screens/RideSummaryScreen';
import { CommunityFeedScreen } from '../features/feed/screens/CommunityFeedScreen';
import { RideDetailScreen } from '../features/feed/screens/RideDetailScreen';

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Home: undefined;
  CreateRide: { tab?: 'discover' } | undefined;
  JoinRide: undefined;
  Map: { injectedRoute?: any } | undefined;
  RideSummary: { stats: any } | undefined;
  Feed: undefined;
  RideDetail: { ride: any };
  Profile: undefined;
  Help: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Login"
      screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: '#0D0D0D' } }}
    >
      <Stack.Screen name="Login"       component={LoginScreen} />
      <Stack.Screen name="Register"    component={RegisterScreen} />
      <Stack.Screen name="Home"        component={HomeScreen} />
      <Stack.Screen name="CreateRide"  component={CreateRideScreen} />
      <Stack.Screen name="JoinRide"    component={JoinRideScreen} />
      <Stack.Screen name="Map"         component={MapScreen} />
      <Stack.Screen name="RideSummary" component={RideSummaryScreen} />
      <Stack.Screen name="Feed"        component={CommunityFeedScreen} />
      <Stack.Screen name="RideDetail"  component={RideDetailScreen} />
      <Stack.Screen name="Profile"     component={ProfileScreen} />
      <Stack.Screen name="Help"        component={HelpScreen} />
    </Stack.Navigator>
  );
}
