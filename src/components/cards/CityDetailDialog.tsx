'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, MapPin, Star, X } from 'lucide-react';

import PlacePhoto from './PlacePhoto';
import type { RecommendedCity } from '@/src/lib/trip-planner/schema';
import type { PlaceDetails } from '@/src/services/google-places';

type CityDetailDialogProps = {
  city: RecommendedCity | null;
  cityPlace?: PlaceDetails;
  attractionPlaces: Record<string, PlaceDetails>;
  onClose: () => void;
};

export default function CityDetailDialog({ city, cityPlace, attractionPlaces, onClose }: CityDetailDialogProps) {
  useEffect(() => {
    if (!city) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [city, onClose]);

  return (
    <AnimatePresence>
      {city && (
        <motion.div className="dialog-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}>
          <motion.section className="city-dialog" role="dialog" aria-modal="true" aria-labelledby="city-dialog-title" initial={{ opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }}>
            <div className="dialog-heading">
              <div>
                <p className="eyebrow"><MapPin size={13} /> CITY GUIDE</p>
                <h2 id="city-dialog-title">{city.cityName}</h2>
                <p className="dialog-address">{cityPlace?.formattedAddress ?? city.photoSearchQuery}</p>
              </div>
              <button type="button" className="icon-button" aria-label="Close city guide" onClick={onClose}><X size={19} /></button>
            </div>
            <p className="dialog-intro">{city.description}</p>
            <div className="attraction-list">
              {city.placesToVisit.map((attraction, index) => {
                const details = attractionPlaces[attraction.photoSearchQuery];
                return (
                  <article className="attraction-row" key={attraction.photoSearchQuery}>
                    <div className="attraction-number">0{index + 1}</div>
                    <PlacePhoto photoUrl={details?.photoUrl} query={attraction.photoSearchQuery} className="attraction-photo" />
                    <div className="attraction-copy">
                      <div className="attraction-title-line">
                        <h3>{attraction.name}</h3>
                        {typeof details?.rating === 'number' && <span className="rating"><Star size={12} fill="currentColor" /> {details.rating.toFixed(1)}</span>}
                      </div>
                      <p className="attraction-category">{details?.category ?? attraction.category}</p>
                      <p>{attraction.description}</p>
                      {attraction.vibesMatched.length > 0 && <p className="place-vibes">{attraction.vibesMatched.join(' · ')}</p>}
                      {attraction.dietaryOptions?.length ? <p className="place-diet">{attraction.dietaryOptions.join(' · ')} options</p> : null}
                      {details?.formattedAddress && <p className="attraction-address"><MapPin size={12} /> {details.formattedAddress}</p>}
                      {details?.placeId && <a className="place-details-link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(attraction.photoSearchQuery)}&query_place_id=${encodeURIComponent(details.placeId)}`} target="_blank" rel="noreferrer">Open place <ArrowUpRight size={13} /></a>}
                    </div>
                  </article>
                );
              })}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}