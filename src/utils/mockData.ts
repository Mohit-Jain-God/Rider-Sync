export const MOCK_FEED = [
  {
    id: '1',
    user: { name: 'Arjun Mehta', initials: 'AM', color: '#FF6B00' },
    title: 'Mumbai → Pune Express',
    distance: '148 km',
    duration: '2h 15m',
    riders: 6,
    date: '2 hours ago',
    likes: 24,
    image: 'https://images.unsplash.com/photo-1633380010618-80a758702d71?w=600&q=80',
    tags: ['#GroupRide', '#MumbaiPune'],
  },
  {
    id: '2',
    user: { name: 'Priya Singh', initials: 'PS', color: '#1D9E75' },
    title: 'Ghat Section — Khandala',
    distance: '62 km',
    duration: '1h 30m',
    riders: 4,
    date: '1 day ago',
    likes: 41,
    image: 'https://images.unsplash.com/photo-1764748067741-1215f8975c22?w=600&q=80',
    tags: ['#GhatRide', '#Khandala'],
  },
  {
    id: '3',
    user: { name: 'Rohan Verma', initials: 'RV', color: '#1565C0' },
    title: 'Midnight City Cruise',
    distance: '35 km',
    duration: '0h 50m',
    riders: 8,
    date: '3 days ago',
    likes: 89,
    image: 'https://images.unsplash.com/photo-1671472218732-759dac911e20?w=600&q=80',
    tags: ['#NightRide', '#Mumbai'],
  },
];

export const MOCK_CHALLENGES = [
  { id: '1', title: '100 km in a day', progress: 68, goal: 100, unit: 'km', color: '#FF6B00' },
  { id: '2', title: '10 Group Rides',  progress: 4,  goal: 10,  unit: 'rides', color: '#1D9E75' },
  { id: '3', title: 'Pune Ghat Master', progress: 2, goal: 5,  unit: 'climbs', color: '#1565C0' },
];

export const MOCK_GARAGE = [
  { id: '1', name: 'Royal Enfield Himalayan', year: '2023', cc: 450, color: 'Slate Grey', mileage: '4,280 km' },
];

export const QUICK_MESSAGES = [
  '👍 Copy that',
  '⛽ Need fuel stop',
  '🛑 Slowing down',
  '✅ All good here',
  '📍 At the signal',
  '☕ Break needed',
];
