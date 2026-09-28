'use client';

import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

export type PlaceDetails = {
  placeId?: string;
  displayName?: string;
  formattedAddress?: string;
  rating?: number;
  category?: string;
  photoUrl?: string;
  position?: { lat: number; lng: number };
};

let configuredMapsKey: string | undefined;
export function loadGoogleMapsLibrary(name: 'maps'): Promise<google.maps.MapsLibrary>;
export function loadGoogleMapsLibrary(name: 'places'): Promise<google.maps.PlacesLibrary>;
export async function loadGoogleMapsLibrary(name: 'maps' | 'places') {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) {
    throw new Error('Google Maps key is not configured.');
  }
  if (configuredMapsKey !== key) {
    setOptions({ key, v: 'weekly' });
    configuredMapsKey = key;
  }
  return importLibrary(name);
}

export async function getPlaceDetails(query: string): Promise<PlaceDetails | undefined> {
  if (!query.trim()) {
    return undefined;
  }
  try {
    const library = await loadGoogleMapsLibrary('places');
    if (!library) {
      return undefined;
    }
    const { places } = await library.Place.searchByText({
      textQuery: query,
      fields: ['id', 'displayName', 'location', 'formattedAddress', 'photos', 'rating', 'types'],
      maxResultCount: 1,
    });
    const place = places[0];
    if (!place) {
      return undefined;
    }
    return {
      placeId: place.id ?? undefined,
      displayName: place.displayName ?? undefined,
      formattedAddress: place.formattedAddress ?? undefined,
      rating: place.rating ?? undefined,
      category: place.types?.[0]?.replaceAll('_', ' '),
      photoUrl: place.photos?.[0]?.getURI({ maxWidth: 1400, maxHeight: 900 }),
      position: place.location?.toJSON(),
    };
  } catch {
    return undefined;
  }
}

export async function getPlacePhoto(query: string): Promise<string | undefined> {
  return (await getPlaceDetails(query))?.photoUrl;
}