'use client';

import { motion } from 'framer-motion';
import { ArrowUpRight, MapPin, Sparkles } from 'lucide-react';

import PlacePhoto from './PlacePhoto';
import type { RecommendedCity } from '@/src/lib/trip-planner/schema';
import type { PlaceDetails } from '@/src/services/google-places';

type CityCardProps = {
  city: RecommendedCity;
  country: string;
  index: number;
  place?: PlaceDetails;
  active: boolean;
  onHover: () => void;
  onOpen: () => void;
};

export default function CityCard({ city, country, index, place, active, onHover, onOpen }: CityCardProps) {
  return (
    <motion.button
      type="button"
      onMouseEnter={onHover}
      onFocus={onHover}
      onClick={onOpen}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07, duration: 0.35 }}
      className={`city-card text-left ${active ? 'city-card-active' : ''}`}
      aria-label={`Explore ${city.cityName}`}
    >
      <PlacePhoto photoUrl={place?.photoUrl} query={city.photoSearchQuery} className="city-card-photo">
        <span className="city-card-index">{String(index + 1).padStart(2, '0')}</span>
        <span className="city-card-open" aria-hidden="true"><ArrowUpRight size={17} /></span>
        <div className="city-photo-caption">
          <span><MapPin size={13} /> {place?.formattedAddress?.split(',').slice(-2).join(',').trim() || country}</span>
          <h3>{city.cityName}</h3>
        </div>
      </PlacePhoto>
      <div className="city-card-body">
        <p className="city-match"><Sparkles size={14} /> A thoughtful match</p>
        <p className="city-reason">{city.description}</p>
        <p className="city-summary">{city.placesToVisit.slice(0, 3).map((placeToVisit) => placeToVisit.name).join(' · ')}</p>
        <div className="city-card-foot">
          <span>{city.placesToVisit.length} {city.placesToVisit.length === 1 ? 'place' : 'places'} to explore</span>
          {place?.rating ? <span className="place-rating">★ {place.rating.toFixed(1)}</span> : <span>Open city guide ↗</span>}
        </div>
      </div>
    </motion.button>
  );
}