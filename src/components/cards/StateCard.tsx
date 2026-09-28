'use client';

import { motion } from 'framer-motion';
import { ArrowUpRight, MapPin, Sparkles } from 'lucide-react';

import PlacePhoto from './PlacePhoto';
import type { RecommendedState } from '@/src/lib/trip-planner/schema';
import type { PlaceDetails } from '@/src/services/google-places';

type StateCardProps = {
  state: RecommendedState;
  country: string;
  index: number;
  place?: PlaceDetails;
  active: boolean;
  onHover: () => void;
  onOpen: () => void;
};

export default function StateCard({ state, country, index, place, active, onHover, onOpen }: StateCardProps) {
  const placeCount = state.cities.reduce((total, city) => total + city.placesToVisit.length, 0);

  return (
    <motion.button
      type="button"
      onMouseEnter={onHover}
      onFocus={onHover}
      onClick={onOpen}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.35 }}
      className={`state-card text-left ${active ? 'city-card-active' : ''}`}
      aria-label={`Explore ${state.stateName}`}
    >
      <PlacePhoto photoUrl={place?.photoUrl} query={state.photoSearchQuery} className="state-card-photo">
        <span className="city-card-index">{String(index + 1).padStart(2, '0')}</span>
        <span className="city-card-open" aria-hidden="true"><ArrowUpRight size={17} /></span>
        <div className="city-photo-caption">
          <span><MapPin size={13} /> {place?.formattedAddress?.split(',').slice(-2).join(',').trim() || country}</span>
          <h3>{state.stateName}</h3>
        </div>
      </PlacePhoto>
      <div className="state-card-body">
        <p className="city-match"><Sparkles size={14} /> A thoughtful regional match</p>
        <p className="state-reason">{state.matchReason}</p>
        <div className="city-card-foot">
          <span>{state.cities.length} {state.cities.length === 1 ? 'city' : 'cities'} · {placeCount} {placeCount === 1 ? 'experience' : 'experiences'}</span>
          {place?.rating ? <span className="place-rating">★ {place.rating.toFixed(1)}</span> : <span>Explore region ↗</span>}
        </div>
      </div>
    </motion.button>
  );
}