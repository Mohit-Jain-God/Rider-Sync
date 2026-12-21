import React from 'react';
import './src/utils/MapboxConfig'; // Initialize Mapbox early
import './src/tasks/backgroundLocationTask'; // Register TaskManager globally
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppProvider } from './src/context/AppContext';
import { AuthProvider } from './src/context/AuthContext';
import { RideProvider } from './src/context/RideContext';
import { AppNavigator } from './src/navigation/AppNavigator';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <RideProvider>
            <AppProvider>
              <NavigationContainer>
                <StatusBar style="light" backgroundColor="#0D0D0D" />
                <AppNavigator />
              </NavigationContainer>
            </AppProvider>
          </RideProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
