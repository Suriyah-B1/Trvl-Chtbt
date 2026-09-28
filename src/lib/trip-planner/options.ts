export const TRIP_VIBES = [
  { value: 'adventure', label: 'Adventure', icon: '⛰', color: 'mint' },
  { value: 'wellness', label: 'Wellness & Spa', icon: '✳', color: 'lilac' },
  { value: 'food_and_drink', label: 'Food & Drink', icon: '◒', color: 'peach' },
  { value: 'culture_and_history', label: 'Culture & History', icon: '⌂', color: 'blue' },
  { value: 'nightlife', label: 'Nightlife', icon: '☾', color: 'lilac' },
  { value: 'hidden_gems', label: 'Hidden gems', icon: '✧', color: 'peach' },
  { value: 'luxury', label: 'Luxury', icon: '◇', color: 'mint' },
  { value: 'family_friendly', label: 'Family-friendly', icon: '⌘', color: 'blue' },
  { value: 'off_the_beaten_path', label: 'Off the beaten path', icon: '↗', color: 'mint' },
  { value: 'beach_and_water', label: 'Beach & Water', icon: '≈', color: 'blue' },
  { value: 'photography', label: 'Photography', icon: '▧', color: 'peach' },
  { value: 'local_markets', label: 'Local markets', icon: '◉', color: 'lilac' },
] as const;

export const DIETARY_OPTIONS = [
  { value: 'vegetarian', label: 'Vegetarian', icon: '✿' },
  { value: 'vegan', label: 'Vegan', icon: '❋' },
  { value: 'halal', label: 'Halal', icon: '☼' },
] as const;

export const OCCASION_OPTIONS = [
  { value: 'honeymoon', label: 'Honeymoon', icon: '♡' },
  { value: 'anniversary', label: 'Anniversary', icon: '✧' },
  { value: 'birthday', label: 'Birthday', icon: '✳' },
  { value: 'bachelorette', label: 'Bachelorette', icon: '◒' },
  { value: 'graduation', label: 'Graduation', icon: '⌑' },
  { value: 'just_a_vacation', label: 'Just a vacation', icon: '↗' },
] as const;

export const PACE_OPTIONS = [
  { value: 'pack_it_in', label: 'Pack it in', description: 'See more, make every day count', icon: '↗' },
  { value: 'balanced', label: 'Balanced', description: 'A little adventure, room to breathe', icon: '◐' },
  { value: 'relaxed', label: 'Relaxed', description: 'Slow mornings and open afternoons', icon: '≈' },
] as const;