'use client';

import { motion } from 'framer-motion';
import { ArrowUpRight, MapPin, Sparkles } from 'lucide-react';

import type { RecommendedCity } from '@/src/lib/trip-planner/schema';
import type { PlaceDetails } from '@/src/components/map/TripMap';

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
      <div className="city-card-photo" style={place?.photoUrl ? { backgroundImage: `linear-gradient(180deg, transparent 35%, rgba(12, 34, 31, .66)), url("${place.photoUrl}")` } : undefined}>
        <span className="city-card-index">0{index + 1}</span>
        <span className="city-card-open" aria-hidden="true"><ArrowUpRight size={17} /></span>
        {!place?.photoUrl && <span className="city-photo-fallback">{city.cityName.slice(0, 1)}</span>}
        <div className="city-photo-caption">
          <span><MapPin size={13} /> {place?.formattedAddress?.split(',').slice(-2).join(',').trim() || country}</span>
          <h3>{city.cityName}</h3>
        </div>
      </div>
      <div className="city-card-body">
        <p className="city-match"><Sparkles size={14} /> A thoughtful match</p>
        <p className="city-reason">{city.matchReason}</p>
        <p className="city-summary">{city.summary}</p>
        <div className="city-card-foot">
          <span>{city.recommendedAttractions.length} places to explore</span>
          {place?.rating ? <span className="place-rating">★ {place.rating.toFixed(1)}</span> : <span>Open city guide ↗</span>}
        </div>
      </div>
    </motion.button>
  );
}