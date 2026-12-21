import React, { createContext, useContext, useState } from 'react';

export interface Ride {
  id: string;
  name: string;
  inviteCode: string;
  speedLimit: number;
  leaderId: string;
  status: 'waiting' | 'active' | 'completed';
}

interface RideContextType {
  currentRide: Ride | null;
  setCurrentRide: (ride: Ride | null) => void;
  
  // Navigation State
  startCoords: number[] | null; // [lng, lat]
  setStartCoords: (coords: number[] | null) => void;
  endCoords: number[] | null;
  setEndCoords: (coords: number[] | null) => void;
  routeGeoJSON: any | null;
  setRouteGeoJSON: (geojson: any | null) => void;
}

const RideContext = createContext<RideContextType | null>(null);

export function RideProvider({ children }: { children: React.ReactNode }) {
  const [currentRide, setCurrentRide] = useState<Ride | null>(null);
  const [startCoords, setStartCoords] = useState<number[] | null>(null);
  const [endCoords, setEndCoords] = useState<number[] | null>(null);
  const [routeGeoJSON, setRouteGeoJSON] = useState<any | null>(null);

  return (
    <RideContext.Provider value={{ 
      currentRide, setCurrentRide,
      startCoords, setStartCoords,
      endCoords, setEndCoords,
      routeGeoJSON, setRouteGeoJSON
    }}>
      {children}
    </RideContext.Provider>
  );
}

export function useRide() {
  const ctx = useContext(RideContext);
  if (!ctx) throw new Error('useRide must be used within RideProvider');
  return ctx;
}
