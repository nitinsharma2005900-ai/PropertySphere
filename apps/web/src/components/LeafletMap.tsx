'use client';

import React, { useEffect, useRef } from 'react';
import type L from 'leaflet';

export interface MapMarkerItem {
  id: string;
  title: string;
  subtitle: string;
  rentLabel: string;
  latitude: number;
  longitude: number;
}

export function LeafletMap({
  markers,
  selectedId,
  onSelect,
}: {
  markers: MapMarkerItem[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    let mounted = true;
    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const leaflet = (await import('leaflet')).default;
      if (!mounted || !containerRef.current) return;

      const centerLat = markers[0]?.latitude ?? 19.0607;
      const centerLon = markers[0]?.longitude ?? 72.8265;

      const map = leaflet.map(containerRef.current, {
        center: [centerLat, centerLon],
        zoom: 5,
        scrollWheelZoom: true,
      });

      leaflet
        .tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        })
        .addTo(map);

      mapRef.current = map;

      markers.forEach((m) => {
        const icon = leaflet.divIcon({
          className: 'custom-ps-pin',
          html: `<div style="background:#064E3B;color:#FAF7F0;border:2px solid #C5A059;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 10px rgba(0,0,0,0.25);">${m.rentLabel}</div>`,
        });

        const marker = leaflet.marker([m.latitude, m.longitude], { icon }).addTo(map);
        marker.bindPopup(`<strong>${m.title}</strong><br/><span style="font-size:12px;">${m.subtitle}</span>`);
        marker.on('click', () => onSelect?.(m.id));
      });

      if (markers.length > 1) {
        const bounds = leaflet.latLngBounds(markers.map((m) => [m.latitude, m.longitude] as [number, number]));
        map.fitBounds(bounds, { padding: [40, 40] });
      }
    }

    initMap();
    return () => {
      mounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [markers, selectedId, onSelect]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[380px] rounded-2xl overflow-hidden border border-gold/30 shadow-lg"
    />
  );
}
