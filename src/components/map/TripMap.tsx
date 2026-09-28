/// <reference types="google.maps" />

'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { MapPin, Navigation, Satellite } from 'lucide-react';

import type { RecommendedCity } from '@/src/lib/trip-planner/schema';
import { getPlaceDetails, loadGoogleMapsLibrary } from '@/src/services/google-places';
import type { PlaceDetails } from '@/src/services/google-places';

export type { PlaceDetails } from '@/src/services/google-places';

type TripMapProps = {
  cities: RecommendedCity[];
  focusedCity?: RecommendedCity | null;
  detailCity?: RecommendedCity | null;
  onCitySelect: (city: RecommendedCity) => void;
  onCityPlaces: (places: Record<string, PlaceDetails>) => void;
  onAttractionPlaces: (places: Record<string, PlaceDetails>) => void;
};

export default function TripMap({ cities, focusedCity, detailCity, onCitySelect, onCityPlaces, onAttractionPlaces }: TripMapProps) {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<google.maps.Map | null>(null);
  const markers = useRef<google.maps.Marker[]>([]);
  const attractionMarkers = useRef<google.maps.Marker[]>([]);
  const [mapError, setMapError] = useState(false);
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const selectCity = useEffectEvent(onCitySelect);
  const reportCityPlaces = useEffectEvent(onCityPlaces);
  const reportAttractionPlaces = useEffectEvent(onAttractionPlaces);

  useEffect(() => {
    if (!apiKey || !mapElement.current || cities.length === 0) {
      return;
    }

    let cancelled = false;
    let localMarkers: google.maps.Marker[] = [];

    async function initializeMap() {
      try {
        const library = await loadGoogleMapsLibrary('maps');
        if (!library) {
          return;
        }
        const { Map } = library;
        if (cancelled || !mapElement.current) {
          return;
        }

        const map = new Map(mapElement.current, {
          center: { lat: 20, lng: 0 },
          zoom: 2,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          clickableIcons: false,
          backgroundColor: '#e7ece7',
        });
        mapInstance.current = map;
        const bounds = new google.maps.LatLngBounds();
        const foundPlaces = await Promise.all(cities.map(async (city) => ({
          city,
          place: await getPlaceDetails(city.photoSearchQuery),
        })));

        if (cancelled) {
          return;
        }

        const resolved: Record<string, PlaceDetails> = {};
        localMarkers = foundPlaces.flatMap(({ city, place }) => {
          if (!place?.position) {
            return [];
          }
          const position = place.position;
          bounds.extend(position);
          resolved[city.cityName] = place;
          const marker = new google.maps.Marker({ map, position, title: city.cityName });
          marker.addListener('click', () => selectCity(city));
          return [marker];
        });
        markers.current = localMarkers;
        reportCityPlaces(resolved);
        if (Object.keys(resolved).length > 1) {
          map.fitBounds(bounds, 56);
        } else if (Object.keys(resolved).length === 1) {
          map.setCenter(bounds.getCenter());
          map.setZoom(11);
        }
      } catch {
        if (!cancelled) {
          setMapError(true);
        }
      }
    }

    void initializeMap();
    return () => {
      cancelled = true;
      localMarkers.forEach((marker) => marker.setMap(null));
      attractionMarkers.current.forEach((marker) => marker.setMap(null));
      attractionMarkers.current = [];
      if (markers.current === localMarkers) {
        markers.current = [];
      }
    };
  }, [apiKey, cities]);

  useEffect(() => {
    if (!focusedCity || !apiKey || !mapInstance.current) {
      return;
    }

    const place = markers.current.find((marker) => marker.getTitle() === focusedCity.cityName);
    const position = place?.getPosition();
    if (position) {
      mapInstance.current.panTo(position);
      mapInstance.current.setZoom(10);
    }
  }, [focusedCity, apiKey]);

  useEffect(() => {
    if (!detailCity || !apiKey) {
      reportAttractionPlaces({});
      return;
    }

    const selectedCity = detailCity;
    let cancelled = false;
    async function loadAttractions() {
      try {
        const found = await Promise.all(selectedCity.placesToVisit.map(async (attraction) => [
          attraction.photoSearchQuery,
          await getPlaceDetails(attraction.photoSearchQuery) ?? {},
        ] as const));

        if (!cancelled) {
          reportAttractionPlaces(Object.fromEntries(found));
          const map = mapInstance.current;
          if (map) {
            attractionMarkers.current = found.flatMap(([, details]) => {
              if (details.position) {
                return [new google.maps.Marker({ map, position: details.position })];
              }
              return [];
            });
          }
        }
      } catch {
        if (!cancelled) {
          reportAttractionPlaces({});
        }
      }
    }

    void loadAttractions();
    return () => {
      cancelled = true;
      attractionMarkers.current.forEach((marker) => marker.setMap(null));
      attractionMarkers.current = [];
    };
  }, [detailCity, apiKey]);

  if (!apiKey || mapError) {
    return (
      <div className="map-placeholder" role="img" aria-label="Map preview unavailable">
        <div className="map-grid" />
        <div className="map-note">
          <span className="map-note-icon"><MapPin size={17} /></span>
          <div>
            <p>{mapError ? 'Map could not load' : 'Your map is ready to connect'}</p>
            <span>{mapError ? 'Check the Google Maps key and enabled APIs.' : 'Add a restricted Maps key to load live pins and place photos.'}</span>
          </div>
        </div>
        <div className="map-coordinate">{cities.length} cities · Places search</div>
      </div>
    );
  }

  return (
    <div className="map-shell">
      <div className="map-label"><Satellite size={15} /> CITY MAP <span>{cities.length} pins</span></div>
      <div className="map-canvas" ref={mapElement} />
      <a className="map-link" href={`https://www.google.com/maps/search/${encodeURIComponent(cities.map((city) => city.photoSearchQuery).join(' | '))}`} target="_blank" rel="noreferrer">
        <Navigation size={14} /> Open in Maps
      </a>
    </div>
  );
}