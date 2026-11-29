'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileCheck2,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, formatINR } from '@/lib/api';

interface ListingItem {
  id: string;
  title: string;
  summary: string;
  askingRentInr: string;
  unit: {
    bhk: number;
    areaSqFt: number;
    property: {
      name: string;
      locality: string;
      city: string;
      images: string[];
    };
  };
}

export default function HomePage() {
  const router = useRouter();
  const [cityQuery, setCityQuery] = useState('');

  const { data } = useQuery({
    queryKey: ['featured-listings'],
    queryFn: () => apiFetch<{ items: ListingItem[] }>('/listings?limit=3', { token: null }),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (cityQuery.trim()) params.set('q', cityQuery.trim());
    router.push(`/listings?${params.toString()}`);
  };

  return (
    <div className="overflow-x-hidden">
      {/* Hero Section */}
      <section className="relative bg-forest text-ivory py-20 lg:py-28 px-4 sm:px-6 lg:px-8">
        <div
          className="absolute inset-0 opacity-20 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1800&q=80')",
          }}
        />
        <div className="relative max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gold/20 border border-gold/40 text-gold-light text-xs font-semibold tracking-wider uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              India · Rental marketplace demo
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight">
              Find a place{' '}
              <span className="text-gold">to call home.</span>
            </h1>
            <p className="text-ivory/85 text-lg max-w-2xl leading-relaxed">
              Explore thoughtfully presented homes, compare rental costs, schedule a visit and manage your rental journey in one place. All listings are illustrative assessment data.
            </p>

            {/* Interactive Search Bar */}
            <form
              onSubmit={handleSearch}
              className="flex flex-col sm:flex-row gap-3 p-2 rounded-2xl bg-ivory text-charcoal shadow-2xl max-w-xl"
            >
              <div className="flex items-center gap-2.5 flex-1 px-3">
                <MapPin className="w-5 h-5 text-forest shrink-0" />
                <input
                  type="text"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Search property or locality..."
                  className="w-full py-2.5 bg-transparent text-sm focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-forest text-ivory font-semibold text-sm flex items-center justify-center gap-2 hover:bg-emerald transition-colors"
              >
                <Search className="w-4 h-4" />
                Explore Listings
              </button>
            </form>
          </motion.div>

          {/* Bento Highlight Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="lg:col-span-5 grid grid-cols-2 gap-4"
          >
            <div className="p-5 rounded-2xl bg-charcoal/70 border border-gold/30 backdrop-blur-md">
              <ShieldCheck className="w-6 h-6 text-gold mb-3" />
              <p className="text-2xl font-serif font-bold text-ivory">Clear rental terms</p>
              <p className="text-xs text-ivory/75 mt-1">
                See monthly rent, security deposit and availability before applying.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-charcoal/70 border border-gold/30 backdrop-blur-md">
              <TrendingUp className="w-6 h-6 text-emerald-500 mb-3" />
              <p className="text-2xl font-serif font-bold text-ivory">Portfolio insights</p>
              <p className="text-xs text-ivory/75 mt-1">
                Owners can review occupancy, collections and rental performance.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-charcoal/70 border border-gold/30 backdrop-blur-md">
              <FileCheck2 className="w-6 h-6 text-gold mb-3" />
              <p className="text-2xl font-serif font-bold text-ivory">Visit to lease</p>
              <p className="text-xs text-ivory/75 mt-1">
                Inquiry → Visit → Application → Approval → E-Sign → Lease → Rent → Renewal.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-charcoal/70 border border-gold/30 backdrop-blur-md">
              <Wrench className="w-6 h-6 text-emerald-500 mb-3" />
              <p className="text-2xl font-serif font-bold text-ivory">Dedicated portals</p>
              <p className="text-xs text-ivory/75 mt-1">
                Owner, Broker, Prospect, Active Tenant, Facility Manager & Admin.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Featured Residences */}
      <section className="max-w-7xl mx-auto py-16 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald">Curated Portfolio</p>
            <h2 className="font-serif text-3xl font-bold text-forest dark:text-ivory mt-1">
              Featured Luxury Residences
            </h2>
          </div>
          <Link
            href="/listings"
            className="inline-flex items-center gap-2 text-sm font-semibold text-forest dark:text-gold hover:underline"
          >
            View All Residences <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid md:grid-cols-3 gap-7">
          {(data?.items ?? []).map((item) => (
            <Link
              key={item.id}
              href={`/listings/${item.id}`}
              className="group rounded-2xl overflow-hidden bg-white dark:bg-charcoal-800 border border-gold/25 shadow-sm hover:shadow-xl transition-all"
            >
              <div className="relative h-56 overflow-hidden bg-forest/10">
                <img
                  src={
                    item.unit.property.images?.[0] ||
                    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80'
                  }
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-charcoal/80 text-gold text-xs font-semibold">
                  {item.unit.bhk} BHK · {item.unit.areaSqFt} sq.ft
                </span>
              </div>
              <div className="p-5 space-y-2">
                <p className="text-xs font-medium text-emerald flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {item.unit.property.locality}, {item.unit.property.city}
                </p>
                <h3 className="font-serif text-lg font-bold text-charcoal dark:text-ivory line-clamp-1">
                  {item.title}
                </h3>
                <p className="text-xs text-charcoal/70 dark:text-ivory/70 line-clamp-2">{item.summary}</p>
                <div className="pt-3 border-t border-gold/15 flex items-center justify-between">
                  <span className="text-lg font-bold text-forest dark:text-gold">
                    {formatINR(item.askingRentInr)}
                    <span className="text-xs font-normal text-charcoal/60 dark:text-ivory/60"> /mo</span>
                  </span>
                  <span className="text-xs font-semibold text-forest dark:text-emerald-500 group-hover:translate-x-1 transition-transform">
                    Inspect →
                  </span>
                </div>
              </div>
            </Link>
          ))}
          {(!data || data.items.length === 0) && (
            <div className="md:col-span-3 p-10 rounded-2xl border border-dashed border-gold/40 text-center text-sm text-charcoal/70 dark:text-ivory/70">
              <Building2 className="w-8 h-8 mx-auto mb-2 text-gold" />
              Connect the PropertySphere API to browse live seeded listings, or visit{' '}
              <Link href="/listings" className="text-forest dark:text-gold underline font-semibold">
                Explore Listings
              </Link>
              .
            </div>
          )}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12"><p className="text-xs uppercase tracking-widest text-emerald font-semibold">Explore by destination</p><h2 className="font-serif text-3xl font-bold mt-2 mb-6">Find homes in your city</h2><div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">{['Indore','Mumbai','Bengaluru','Pune','Hyderabad','Bhopal','New Delhi','Jaipur','Ahmedabad','Chennai','Kolkata'].map(city=><Link key={city} href={'/listings?city='+encodeURIComponent(city)} className="group p-5 rounded-2xl border border-gold/25 bg-white dark:bg-charcoal-800 hover:border-gold transition-colors"><MapPin className="w-5 h-5 text-gold mb-3"/><h3 className="font-serif text-xl font-bold">{city}</h3><p className="text-sm mt-2 text-forest dark:text-gold">Explore demo rentals →</p></Link>)}</div></section>
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid md:grid-cols-2 gap-6"><article className="p-8 rounded-3xl bg-forest text-ivory"><h2 className="font-serif text-2xl font-bold">For property owners</h2><p className="my-4 text-ivory/80">Organize your portfolio, review applications and manage leases, rent and maintenance.</p><Link href="/auth/register" className="inline-block px-5 py-3 rounded-xl bg-gold text-charcoal font-semibold">Create an account</Link></article><article className="p-8 rounded-3xl bg-white dark:bg-charcoal-800 border border-gold/25"><h2 className="font-serif text-2xl font-bold">Plan your move</h2><p className="my-4">Understand deposits, budget for monthly rent and prepare for a property visit.</p><Link href="/guides" className="inline-block px-5 py-3 rounded-xl bg-forest text-ivory font-semibold">Read rental guides</Link></article></section>
      {/* Lifecycle Strip */}
      <section className="bg-ivory-100 dark:bg-charcoal-800/60 border-y border-gold/20 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-serif text-2xl font-bold text-center text-forest dark:text-ivory mb-8">
            Your rental journey, step by step
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {[
              '1. Inquiry',
              '2. Site Visit',
              '3. Application',
              '4. Approval',
              '5. E-Sign',
              '6. Activation',
              '7. INR Rent',
              '8. Renewal',
            ].map((step) => (
              <div
                key={step}
                className="p-3.5 rounded-xl bg-white dark:bg-charcoal border border-gold/25 text-center shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-charcoal dark:text-ivory">{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
