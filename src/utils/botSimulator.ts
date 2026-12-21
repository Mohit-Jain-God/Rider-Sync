import type { RiderPositionMessage, SafetyAlert, ChatMessage } from '../api/websocket/useRideSocket';

export const MUMBAI_PUNE_ROUTE = [
  { latitude: 19.076,   longitude: 72.8777 },
  { latitude: 19.033,   longitude: 73.0297 },
  { latitude: 18.96,    longitude: 73.12   },
  { latitude: 18.94,    longitude: 73.14   },
  { latitude: 18.88,    longitude: 73.38   },
  { latitude: 18.78,    longitude: 73.6    },
  { latitude: 18.66,    longitude: 73.82   },
  { latitude: 18.5204,  longitude: 73.8567 },
];

interface BotConfig {
  userId: string;
  name: string;
  startWaypointIndex: number;
  minSpeed: number;
  maxSpeed: number;
  intervalMs: number;
}

const BOTS: BotConfig[] = [
  { userId: 'bot-rahul-001', name: 'Reckless Rahul', startWaypointIndex: 0, minSpeed: 85, maxSpeed: 108, intervalMs: 2000 },
  { userId: 'bot-singh-002', name: 'Steady Singh',   startWaypointIndex: 2, minSpeed: 58, maxSpeed: 74,  intervalMs: 2500 },
  { userId: 'bot-tony-003',  name: 'Trailing Tony',  startWaypointIndex: 1, minSpeed: 48, maxSpeed: 63,  intervalMs: 3000 },
];

export function startBots(
  updateRider: (pos: RiderPositionMessage) => void,
  triggerAlert: (alert: SafetyAlert) => void,
  addChatMessage: (msg: ChatMessage) => void,
  speedLimit: number
): ReturnType<typeof setInterval>[] {
  const intervals: ReturnType<typeof setInterval>[] = [];
  const lastAlertTime: Record<string, number> = {};

  BOTS.forEach(bot => {
    let waypointIndex = bot.startWaypointIndex;
    let progress = Math.random() * 0.5;

    const tick = () => {
      const fromIdx = waypointIndex % MUMBAI_PUNE_ROUTE.length;
      const toIdx = (waypointIndex + 1) % MUMBAI_PUNE_ROUTE.length;
      const from = MUMBAI_PUNE_ROUTE[fromIdx];
      const to = MUMBAI_PUNE_ROUTE[toIdx];

      progress += 0.04 + Math.random() * 0.02;
      if (progress >= 1) { progress = 0; waypointIndex = toIdx; }

      const lat = from.latitude + (to.latitude - from.latitude) * progress + (Math.random() - 0.5) * 0.001;
      const lng = from.longitude + (to.longitude - from.longitude) * progress + (Math.random() - 0.5) * 0.001;
      const speed = bot.minSpeed + Math.random() * (bot.maxSpeed - bot.minSpeed);

      updateRider({ 
        rideId: 'mock-ride',
        userId: bot.userId, 
        userName: bot.name, 
        userAvatarUrl: null,
        latitude: lat, 
        longitude: lng, 
        altitudeM: 0,
        speedKmh: speed, 
        bearingDegrees: 0,
        accuracyMetres: 10,
        isLeader: false, 
        isSOS: false,
        ts: Date.now(),
        timestamp: new Date().toISOString()
      });

      const now = Date.now();
      if (speed > speedLimit && (!lastAlertTime[bot.userId] || now - lastAlertTime[bot.userId] > 8000)) {
        lastAlertTime[bot.userId] = now;
        triggerAlert({ type: 'SPEED', userId: bot.userId, userName: bot.name, latitude: lat, longitude: lng, message: `${bot.name} exceeded speed limit (${Math.round(speed)} km/h)`, timestamp: new Date().toISOString() });
        addChatMessage({ userId: bot.userId, userName: 'System', body: `⚡ ${bot.name} exceeded speed limit (${Math.round(speed)} km/h)`, timestamp: new Date().toISOString() });
      }
    };

    tick();
    intervals.push(setInterval(tick, bot.intervalMs));
  });

  return intervals;
}

export function startUserMovement(
  setMyPosition: (pos: { latitude: number; longitude: number }) => void,
  setMySpeed: (speed: number) => void
): ReturnType<typeof setInterval> {
  let waypointIndex = 0;
  let progress = 0;

  return setInterval(() => {
    const fromIdx = waypointIndex % MUMBAI_PUNE_ROUTE.length;
    const toIdx = (waypointIndex + 1) % MUMBAI_PUNE_ROUTE.length;
    const from = MUMBAI_PUNE_ROUTE[fromIdx];
    const to = MUMBAI_PUNE_ROUTE[toIdx];

    progress += 0.025 + Math.random() * 0.015;
    if (progress >= 1) { progress = 0; waypointIndex = toIdx; }

    const lat = from.latitude + (to.latitude - from.latitude) * progress + (Math.random() - 0.5) * 0.0005;
    const lng = from.longitude + (to.longitude - from.longitude) * progress + (Math.random() - 0.5) * 0.0005;

    setMyPosition({ latitude: lat, longitude: lng });
    setMySpeed(62 + Math.random() * 16);
  }, 3000);
}
