import React, { createContext, useContext, useState } from 'react';
import { useAuth, User } from './AuthContext';
import { useRide, Ride } from './RideContext';

export interface AppPreferences {
  theme: 'light' | 'dark' | 'system';
  notificationsEnabled: boolean;
}

interface AppContextType {
  user: User | null;
  currentRide: Ride | null;
  preferences: AppPreferences;
  setPreferences: React.Dispatch<React.SetStateAction<AppPreferences>>;
  
  // Legacy setters wrapper mapping to contexts directly
  setUser: (user: User | null) => void;
  setCurrentRide: (ride: Ride | null) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const ride = useRide();

  const [preferences, setPreferences] = useState<AppPreferences>({
    theme: 'system',
    notificationsEnabled: true,
  });

  // Map legacy setters to context (for components that haven't migrated)
  const legacySetUser = (u: User | null) => {
      // Temporary backward shim — auth is actually handled via AuthContext.useAuth().login()
  };
  
  const legacySetCurrentRide = (r: Ride | null) => {
      ride.setCurrentRide(r);
  };

  return (
    <AppContext.Provider
      value={{
        user: auth.user, 
        setUser: legacySetUser,
        currentRide: ride.currentRide, 
        setCurrentRide: legacySetCurrentRide,
        preferences,
        setPreferences
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
