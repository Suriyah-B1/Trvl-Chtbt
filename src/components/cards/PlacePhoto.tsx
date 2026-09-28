'use client';

import { useEffect, useState } from 'react';

const ROYALTY_FREE_FALLBACKS = [
  'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=1400&q=82',
  'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1400&q=82',
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1400&q=82',
  'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1400&q=82',
];

function fallbackPhoto(query: string): string {
  const hash = Array.from(query).reduce((total, character) => total + character.charCodeAt(0), 0);
  return ROYALTY_FREE_FALLBACKS[hash % ROYALTY_FREE_FALLBACKS.length];
}

type PlacePhotoProps = {
  photoUrl?: string;
  query: string;
  className: string;
  children?: React.ReactNode;
};

export default function PlacePhoto({ photoUrl, query, className, children }: PlacePhotoProps) {
  const fallback = fallbackPhoto(query);
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const [loadedPhoto, setLoadedPhoto] = useState<string | null>(null);
  const source = photoUrl && failedPhoto !== photoUrl ? photoUrl : fallback;
  const loaded = loadedPhoto === source;

  useEffect(() => {
    let active = true;
    const image = new window.Image();
    image.onload = () => {
      if (active) setLoadedPhoto(source);
    };
    image.onerror = () => {
      if (active) {
        if (photoUrl && source === photoUrl) {
          setFailedPhoto(photoUrl);
        } else {
          setLoadedPhoto(source);
        }
      }
    };
    image.src = source;
    return () => {
      active = false;
    };
  }, [fallback, photoUrl, source]);

  return (
    <div
      className={`${className} place-photo ${loaded ? 'place-photo-loaded' : 'place-photo-loading'}`}
      role="img"
      aria-label={`Photo for ${query}`}
      style={{ backgroundImage: `linear-gradient(180deg, rgba(12,34,31,.02) 34%, rgba(12,34,31,.72)), url("${source}")` }}
    >
      {!loaded && <span className="photo-skeleton" aria-hidden="true" />}
      {children}
    </div>
  );
}