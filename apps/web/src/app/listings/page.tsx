'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Heart, MapPin, Scale, Search, SlidersHorizontal, X } from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';
import { LeafletMap, MapMarkerItem } from '@/components/LeafletMap';

interface ListingItem {
  id: string;
  title: string;
  summary: string;
  askingRentInr: string;
  depositInr: string;
  unit: {
    id: string;
    unitNumber: string;
    bhk: number;
    areaSqFt: number;
    furnishing: string;
    status: string;
    property: {
      id: string;
      name: string;
      locality: string;
      city: string;
      propertyType: string;
      latitude: number;
      longitude: number;
      images: string[];
    };
  };
}

function ListingsContent() {
  const searchParams = useSearchParams();
  const [city, setCity] = useState(searchParams.get('city') ?? '');
  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [sort, setSort] = useState('recommended');
  const [savedOnly, setSavedOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  useEffect(() => { try { const value = JSON.parse(localStorage.getItem('ps_saved_listings') || '[]'); if (Array.isArray(value)) setFavorites(value.filter(v => typeof v === 'string')); } catch {} setStorageReady(true); }, []);
  useEffect(() => { if (storageReady) localStorage.setItem('ps_saved_listings', JSON.stringify(favorites)); }, [favorites, storageReady]);
  const [bhk, setBhk] = useState('');
  const [maxRent, setMaxRent] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const queryString = useMemo(() => {
    const p = new URLSearchParams({ limit: '50' });
    if (city.trim()) p.set('city', city.trim());
    if (q.trim()) p.set('q', q.trim());
    if (bhk) p.set('bhk', bhk);
    if (maxRent) p.set('maxRent', maxRent);
    return p.toString();
  }, [city, q, bhk, maxRent]);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['listings', queryString],
    queryFn: ({ signal }) => apiFetch<{ items: ListingItem[] }>(`/listings?${queryString}`, { token: null, signal }),
    retry: false,
  });

  const items = [...(data?.items ?? [])].filter(item => !savedOnly || favorites.includes(item.id)).sort((a,b) => sort === 'rent-low' ? Number(a.askingRentInr)-Number(b.askingRentInr) : sort === 'rent-high' ? Number(b.askingRentInr)-Number(a.askingRentInr) : sort === 'area' ? b.unit.areaSqFt-a.unit.areaSqFt : 0);

  const markers: MapMarkerItem[] = items.map((item) => ({
    id: item.id,
    title: item.title,
    subtitle: `${item.unit.property.locality}, ${item.unit.property.city}`,
    rentLabel: formatINR(item.askingRentInr),
    latitude: item.unit.property.latitude,
    longitude: item.unit.property.longitude,
  }));

  const toggleFav = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const comparedItems = items.filter((i) => compareIds.includes(i.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald">Split-Screen Explorer</p>
          <h1 className="font-serif text-3xl font-bold text-forest dark:text-ivory">Residences &amp; Studios</h1>
        </div>
        <div className="flex flex-wrap gap-2.5 items-center">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-charcoal-800 border border-gold/30">
            <Search className="w-4 h-4 text-forest dark:text-gold" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search locality or residence..."
              className="bg-transparent text-sm focus:outline-none w-44"
            />
          </div>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-charcoal-800 border border-gold/30 text-sm"
          >
            <option value="">All Cities</option>
            <option value="Mumbai">Mumbai</option>
            <option value="Bengaluru">Bengaluru</option>
            <option value="Pune">Pune</option>
            <option value="Hyderabad">Hyderabad</option><option value="Indore">Indore</option><option value="Bhopal">Bhopal</option><option value="New Delhi">New Delhi</option><option value="Ahmedabad">Ahmedabad</option><option value="Jaipur">Jaipur</option><option value="Chennai">Chennai</option><option value="Kolkata">Kolkata</option>
          </select>
          <select
            value={bhk}
            onChange={(e) => setBhk(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-charcoal-800 border border-gold/30 text-sm"
          >
            <option value="">Any BHK</option>
            <option value="2">2 BHK</option>
            <option value="3">3 BHK</option>
            <option value="4">4 BHK</option>
          </select>
          <select
            value={maxRent}
            onChange={(e) => setMaxRent(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-charcoal-800 border border-gold/30 text-sm"
          >
            <option value="">Any Budget</option>
            <option value="30000">Up to ₹30,000</option><option value="50000">Up to ₹50,000</option><option value="100000">Up to ₹1,00,000</option><option value="150000">Up to ₹1,50,000</option>
            <option value="175000">Up to ₹1,75,000</option>
            <option value="250000">Up to ₹2,50,000</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-gold/20 py-3"><p className="text-sm" role="status">{isLoading ? 'Loading homes…' : isError ? 'Listings unavailable' : `${items.length} demo residences found`} <span className="block text-xs text-charcoal/60 dark:text-ivory/70">Illustrative properties and photographs for assessment use.</span></p><div className="flex flex-wrap gap-2"><button type="button" aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)} className="px-3 py-2 rounded-lg border border-gold/40 text-sm">{savedOnly ? 'Show all homes' : `Saved homes (${favorites.length})`}</button><select aria-label="Sort listings" value={sort} onChange={e=>setSort(e.target.value)} className="px-3 py-2 rounded-lg bg-white dark:bg-charcoal border border-gold/30 text-sm"><option value="recommended">Recommended</option><option value="rent-low">Rent: Low to high</option><option value="rent-high">Rent: High to low</option><option value="area">Largest area</option></select></div></div>
      {/* Comparison Bar */}
      {comparedItems.length > 0 && (
        <div className="p-4 rounded-2xl bg-forest text-ivory flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Scale className="w-4 h-4 text-gold" />
            Comparing {comparedItems.length} Residences:
            <span className="text-gold-light font-normal">
              {comparedItems.map((c) => `${c.unit.property.name} (${formatINR(c.askingRentInr)})`).join(' · ')}
            </span>
          </div>
          <button
            onClick={() => setCompareIds([])}
            className="text-xs px-3 py-1.5 rounded-lg bg-charcoal/50 hover:bg-charcoal flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      )}

      {/* Split Screen */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-44 rounded-2xl bg-ivory-200/70 dark:bg-charcoal-800 animate-pulse" />
              ))}
            </div>
          ) : isError ? (
            <div role="alert" className="p-8 rounded-2xl border border-gold/40 bg-white dark:bg-charcoal-800 space-y-3">
              <h2 className="font-serif text-xl font-bold">Unable to load residences</h2>
              <p className="text-sm">{error instanceof Error ? error.message : 'Please try again.'}</p>
              <button type="button" disabled={isFetching} onClick={() => void refetch()} className="px-4 py-2 rounded-lg bg-forest text-ivory text-sm font-semibold disabled:opacity-50">Retry</button>
            </div>
          ) : items.length === 0 ? (
            <div className="p-12 rounded-2xl border border-dashed border-gold/40 text-center">
              <SlidersHorizontal className="w-8 h-8 text-gold mx-auto mb-2" />
              <p className="font-serif text-lg font-semibold">No residences match your filters</p>
              <button
                onClick={() => {
                  setCity('');
                  setQ('');
                  setBhk('');
                  setMaxRent('');
                  setSavedOnly(false);
                }}
                className="mt-3 px-4 py-2 rounded-lg bg-forest text-ivory text-xs font-semibold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                onMouseEnter={() => setSelectedId(item.id)}
                className={`rounded-2xl overflow-hidden bg-white dark:bg-charcoal-800 border transition-all grid sm:grid-cols-12 ${
                  selectedId === item.id ? 'border-gold shadow-lg' : 'border-gold/25 shadow-sm'
                }`}
              >
                <div className="sm:col-span-5 h-48 sm:h-full bg-forest/10 relative">
                  <img
                    src={
                      item.unit.property.images?.[0] ||
                      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80'
                    }
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-md bg-charcoal/80 text-ivory text-[11px] font-semibold">
                    {item.unit.status}
                  </span>
                </div>
                <div className="sm:col-span-7 p-5 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-emerald flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {item.unit.property.locality}, {item.unit.property.city}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => toggleFav(item.id)}
                          aria-label="Toggle favorite"
                          className="p-1.5 rounded-lg border border-gold/25 hover:bg-gold/10"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              favorites.includes(item.id) ? 'fill-red-500 text-red-500' : 'text-charcoal/50 dark:text-ivory/50'
                            }`}
                          />
                        </button>
                        <button
                          onClick={() => toggleCompare(item.id)}
                          aria-label="Compare residence"
                          className={`p-1.5 rounded-lg border text-xs ${
                            compareIds.includes(item.id)
                              ? 'bg-forest text-ivory border-forest'
                              : 'border-gold/25 text-charcoal/60 dark:text-ivory/60'
                          }`}
                        >
                          <Scale className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <h2 className="font-serif text-lg font-bold mt-1">{item.title}</h2>
                    <p className="text-xs text-charcoal/70 dark:text-ivory/70 mt-1 line-clamp-2">{item.summary}</p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gold/15">
                    <div>
                      <p className="text-lg font-bold text-forest dark:text-gold">
                        {formatINR(item.askingRentInr)}
                        <span className="text-xs font-normal text-charcoal/60 dark:text-ivory/60"> /mo</span>
                      </p>
                      <p className="text-[11px] text-charcoal/60 dark:text-ivory/60">
                        {item.unit.bhk} BHK · {item.unit.areaSqFt} sq.ft · {item.unit.furnishing}
                      </p>
                    </div>
                    <Link
                      href={`/listings/${item.id}`}
                      className="px-4 py-2 rounded-xl bg-forest text-ivory text-xs font-semibold hover:bg-emerald transition-colors"
                    >
                      View &amp; Apply
                    </Link>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-20 h-[520px]">
          <LeafletMap markers={markers} selectedId={selectedId} onSelect={setSelectedId} />
        </div>
      </div>
    </div>
  );
}

export default function ListingsPage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto p-8 text-sm">Loading residences...</div>}>
      <ListingsContent />
    </Suspense>
  );
}
