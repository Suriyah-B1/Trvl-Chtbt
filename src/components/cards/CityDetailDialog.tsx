'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, MapPin, Star, X } from 'lucide-react';

import type { RecommendedCity } from '@/src/lib/trip-planner/schema';
import type { PlaceDetails } from '@/src/components/map/TripMap';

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
                <p className="dialog-address">{cityPlace?.formattedAddress ?? city.searchQuery}</p>
              </div>
              <button type="button" className="icon-button" aria-label="Close city guide" onClick={onClose}><X size={19} /></button>
            </div>
            <p className="dialog-intro">{city.matchReason} {city.summary}</p>
            <div className="attraction-list">
              {city.recommendedAttractions.map((attraction, index) => {
                const details = attractionPlaces[attraction.searchQuery];
                return (
                  <article className="attraction-row" key={attraction.searchQuery}>
                    <div className="attraction-number">0{index + 1}</div>
                    {details?.photoUrl && <div className="attraction-photo" style={{ backgroundImage: `url("${details.photoUrl}")` }} />}
                    <div className="attraction-copy">
                      <div className="attraction-title-line">
                        <h3>{attraction.name}</h3>
                        {typeof details?.rating === 'number' && <span className="rating"><Star size={12} fill="currentColor" /> {details.rating.toFixed(1)}</span>}
                      </div>
                      <p className="attraction-category">{details?.category ?? attraction.category}</p>
                      <p>{attraction.description}</p>
                      {details?.formattedAddress && <p className="attraction-address"><MapPin size={12} /> {details.formattedAddress}</p>}
                      {details?.placeId && <a className="place-details-link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(attraction.searchQuery)}&query_place_id=${encodeURIComponent(details.placeId)}`} target="_blank" rel="noreferrer">Open place <ArrowUpRight size={13} /></a>}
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