import { destinationCandidateSchema } from './schema';
import type { DestinationCandidate, DestinationCriteria, DestinationProvider } from './types';

const STATIC_DESTINATIONS: DestinationCandidate[] = [
  {
    id: 'rishikesh-india',
    name: 'Rishikesh',
    country: 'India',
    region: 'Uttarakhand',
    short_description: 'A Himalayan riverside base for rafting, yoga, and quieter mountain escapes.',
    supported_interests: ['adventure', 'wellness', 'hidden_gems', 'off_the_beaten_path', 'photography'],
    suitable_traveler_types: ['couple', 'solo', 'friends'],
    suitable_trip_lengths: [5, 7, 10, 15],
    suitable_paces: ['balanced', 'relaxed'],
    suitable_occasions: ['just_a_vacation', 'honeymoon'],
    budget_categories: ['budget', 'mid_range', 'comfortable'],
    tags: ['river', 'mountains', 'yoga'],
  },
  {
    id: 'jaipur-india',
    name: 'Jaipur',
    country: 'India',
    region: 'Rajasthan',
    short_description: 'A vivid city of forts, palaces, craft traditions, and lively local markets.',
    supported_interests: ['culture_and_history', 'local_markets', 'photography', 'food_and_drink'],
    suitable_traveler_types: ['couple', 'family', 'friends', 'solo'],
    suitable_trip_lengths: [3, 5, 7, 10],
    suitable_paces: ['pack_it_in', 'balanced'],
    suitable_occasions: ['just_a_vacation', 'anniversary'],
    budget_categories: ['budget', 'mid_range', 'comfortable', 'luxury'],
    tags: ['forts', 'palaces', 'markets'],
  },
  {
    id: 'goa-india',
    name: 'Goa',
    country: 'India',
    region: 'Goa',
    short_description: 'A coastal mix of beaches, Portuguese heritage, food, and easygoing nightlife.',
    supported_interests: ['beach_and_water', 'nightlife', 'food_and_drink', 'wellness', 'photography'],
    suitable_traveler_types: ['couple', 'friends', 'family', 'solo'],
    suitable_trip_lengths: [5, 7, 10, 15],
    suitable_paces: ['balanced', 'relaxed'],
    suitable_occasions: ['just_a_vacation', 'honeymoon', 'anniversary'],
    budget_categories: ['budget', 'mid_range', 'comfortable', 'luxury'],
    tags: ['beaches', 'coast', 'heritage'],
  },
  {
    id: 'meghalaya-india',
    name: 'Meghalaya',
    country: 'India',
    region: 'Northeast India',
    short_description: 'A lush, less-traveled landscape of waterfalls, living-root bridges, and village trails.',
    supported_interests: ['adventure', 'hidden_gems', 'off_the_beaten_path', 'photography'],
    suitable_traveler_types: ['couple', 'friends', 'solo'],
    suitable_trip_lengths: [7, 10, 15],
    suitable_paces: ['balanced', 'relaxed'],
    suitable_occasions: ['just_a_vacation'],
    budget_categories: ['budget', 'mid_range', 'comfortable'],
    tags: ['waterfalls', 'trails', 'villages'],
  },
  {
    id: 'kerala-india',
    name: 'Kerala',
    country: 'India',
    region: 'Kerala',
    short_description: 'A restorative route through backwaters, spice country, beaches, and slow village life.',
    supported_interests: ['wellness', 'food_and_drink', 'beach_and_water', 'hidden_gems', 'photography'],
    suitable_traveler_types: ['couple', 'family', 'seniors', 'solo'],
    suitable_trip_lengths: [7, 10, 15],
    suitable_paces: ['relaxed', 'balanced'],
    suitable_occasions: ['just_a_vacation', 'honeymoon', 'anniversary'],
    budget_categories: ['mid_range', 'comfortable', 'luxury'],
    tags: ['backwaters', 'spices', 'coast'],
  },
  {
    id: 'ladakh-india',
    name: 'Ladakh',
    country: 'India',
    region: 'Ladakh',
    short_description: 'A high-altitude journey through stark mountain scenery, monasteries, and remote roads.',
    supported_interests: ['adventure', 'culture_and_history', 'hidden_gems', 'off_the_beaten_path', 'photography'],
    suitable_traveler_types: ['couple', 'friends', 'solo'],
    suitable_trip_lengths: [7, 10, 15],
    suitable_paces: ['balanced'],
    suitable_occasions: ['just_a_vacation'],
    budget_categories: ['mid_range', 'comfortable'],
    tags: ['mountains', 'monasteries', 'remote'],
  },
  {
    id: 'kyoto-japan',
    name: 'Kyoto',
    country: 'Japan',
    region: 'Kansai',
    short_description: 'A cultural city of temples, gardens, traditional neighborhoods, and seasonal rituals.',
    supported_interests: ['culture_and_history', 'food_and_drink', 'photography', 'wellness'],
    suitable_traveler_types: ['couple', 'family', 'solo', 'seniors'],
    suitable_trip_lengths: [5, 7, 10],
    suitable_paces: ['balanced', 'relaxed'],
    suitable_occasions: ['just_a_vacation', 'anniversary'],
    budget_categories: ['mid_range', 'comfortable', 'luxury'],
    tags: ['temples', 'gardens', 'heritage'],
  },
];

const validatedDestinations = STATIC_DESTINATIONS.map((candidate) => destinationCandidateSchema.parse(candidate));

export class StaticDestinationProvider implements DestinationProvider {
  async getCandidates(criteria: DestinationCriteria): Promise<DestinationCandidate[]> {
    return validatedDestinations.filter((candidate) => {
      if (criteria.destination_country && candidate.country.toLowerCase() !== criteria.destination_country.toLowerCase()) {
        return false;
      }
      if (criteria.destination_region && candidate.region.toLowerCase() !== criteria.destination_region.toLowerCase()) {
        return false;
      }
      return true;
    });
  }

  async getCandidateById(id: string): Promise<DestinationCandidate | undefined> {
    return validatedDestinations.find((candidate) => candidate.id === id);
  }
}

export function getDestinationProvider(): DestinationProvider {
  return new StaticDestinationProvider();
}
