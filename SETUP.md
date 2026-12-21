# RideSync — React Native (Expo) Setup

## Project Structure
```
rn/
├── App.tsx                         ← Entry point
├── package.json                    ← All dependencies
├── src/
│   ├── navigation/AppNavigator.tsx ← Stack navigator
│   ├── context/AppContext.tsx      ← Global state
│   ├── components/BottomTabBar.tsx ← Custom bottom nav
│   ├── screens/
│   │   ├── LoginScreen.tsx
│   │   ├── RegisterScreen.tsx
│   │   ├── HomeScreen.tsx
│   │   ├── CreateRideScreen.tsx    ← A/B routing + Discover tab
│   │   ├── JoinRideScreen.tsx
│   │   ├── MapScreen.tsx           ← react-native-maps + Quick Broadcast
│   │   ├── FeedScreen.tsx
│   │   ├── ProfileScreen.tsx
│   │   └── HelpScreen.tsx
│   └── utils/
│       ├── botSimulator.ts         ← GPS bot simulation
│       └── mockData.ts             ← Mock feed/garage data
```

## Quick Start

1. **Create a new Expo project:**
   ```bash
   npx create-expo-app RideSync --template blank-typescript
   cd RideSync
   ```

2. **Copy all files from this `/rn/` folder** into your project root.

3. **Install dependencies:**
   ```bash
   npx expo install expo-linear-gradient react-native-maps \
     react-native-safe-area-context react-native-screens \
     react-native-gesture-handler react-native-svg \
     lucide-react-native \
     @react-navigation/native @react-navigation/native-stack \
     @react-navigation/bottom-tabs
   ```

4. **For Maps on Android** — add your Google Maps API key to `app.json`:
   ```json
   {
     "expo": {
       "android": {
         "config": {
           "googleMaps": {
             "apiKey": "YOUR_GOOGLE_MAPS_API_KEY"
           }
         }
       }
     }
   }
   ```

5. **Run:**
   ```bash
   npx expo start
   ```

## Key Features
- 🗺️  Live GPS map with bot simulation (Mumbai → Pune route)
- ⚡  Quick Broadcast panel (Fuel Up, Traffic, Accident, etc.)
- 🆘  SOS emergency button with group broadcast
- 💬  Slide-up group chat with quick replies
- 🛣️  Create Ride with A/B waypoint routing + Discover past rides
- 📊  Feed, Profile, Help screens with full dark theme

## Theme
- Background: `#0D0D0D`
- Surface:    `#1A1A1A`
- Accent:     `#FF6B00` (orange)
- Green:      `#1D9E75`
- Border:     `#2C2C2C`
