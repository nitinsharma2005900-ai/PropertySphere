'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Calendar, CheckCircle2, FileText, MapPin, MessageSquare, Shield } from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

interface ListingDetail {
  id: string;
  title: string;
  summary: string;
  askingRentInr: string;
  depositInr: string;
  availableFrom: string;
  unit: {
    id: string;
    unitNumber: string;
    floor: number;
    bhk: number;
    bathrooms: number;
    areaSqFt: number;
    furnishing: string;
    status: string;
    property: {
      name: string;
      address: string;
      locality: string;
      city: string;
      state: string;
      pincode: string;
      description: string;
      amenities: string[];
      images: string[];
      owner: { fullName: string };
    };
  };
}

export default function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [tab, setTab] = useState<'inquiry' | 'visit' | 'apply'>('apply');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [inquiryMsg, setInquiryMsg] = useState('');
  const [visitDate, setVisitDate] = useState('2026-12-10T11:00');
  const [visitNotes, setVisitNotes] = useState('');
  const [moveInDate, setMoveInDate] = useState('2026-12-15');
  const [leaseTermMonths, setLeaseTermMonths] = useState(12);
  const [monthlyIncome, setMonthlyIncome] = useState(450000);
  const [employmentInfo, setEmploymentInfo] = useState('');

  const { data: listing, isLoading } = useQuery({
    queryKey: ['listing', id],
    queryFn: () => apiFetch<ListingDetail>(`/listings/${id}`, { token: null }),
  });

  if (isLoading) return <div className="max-w-5xl mx-auto p-10">Loading residence details...</div>;
  if (!listing) return <div className="max-w-5xl mx-auto p-10">Listing not found.</div>;

  const ensureAuth = () => {
    if (!user) {
      router.push('/auth/login');
      return false;
    }
    return true;
  };

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth()) return;
    setFeedback(null);
    try {
      await apiFetch('/lifecycle/inquiries', {
        method: 'POST',
        body: JSON.stringify({ listingId: listing.id, message: inquiryMsg }),
      });
      setFeedback({ type: 'ok', msg: 'Inquiry submitted! Track responses in your portal.' });
      setInquiryMsg('');
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Failed to submit inquiry' });
    }
  };

  const handleVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth()) return;
    setFeedback(null);
    try {
      await apiFetch('/lifecycle/visits', {
        method: 'POST',
        body: JSON.stringify({
          unitId: listing.unit.id,
          scheduledAt: new Date(visitDate).toISOString(),
          notes: visitNotes,
        }),
      });
      setFeedback({ type: 'ok', msg: 'Site visit scheduled! Broker notified.' });
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Failed to schedule visit' });
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth()) return;
    setFeedback(null);
    try {
      await apiFetch('/lifecycle/applications', {
        method: 'POST',
        body: JSON.stringify({
          listingId: listing.id,
          moveInDate,
          leaseTermMonths: Number(leaseTermMonths),
          monthlyIncomeInr: Number(monthlyIncome),
          employmentInfo,
        }),
      });
      setFeedback({ type: 'ok', msg: 'Rental application submitted! Track approval in your portal.' });
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Failed to submit application' });
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><Link href="/listings" className="font-semibold text-forest dark:text-gold hover:underline">← All residences</Link><span className="text-xs text-charcoal/70 dark:text-ivory/70">Demo property · Illustrative photos</span></div>
      <div className="grid md:grid-cols-2 gap-4">
        <img
          src={
            listing.unit.property.images?.[0] ||
            'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80'
          }
          alt={listing.title}
          className="w-full h-80 object-cover rounded-2xl border border-gold/25"
        />
        <img
          src={
            listing.unit.property.images?.[1] ||
            'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80'
          }
          alt={listing.unit.property.name}
          className="w-full h-80 object-cover rounded-2xl border border-gold/25"
        />
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              {listing.unit.property.address}, {listing.unit.property.locality}, {listing.unit.property.city} -{' '}
              {listing.unit.property.pincode}
            </p>
            <h1 className="font-serif text-3xl font-bold text-forest dark:text-ivory mt-2">{listing.title}</h1>
            <p className="text-sm text-charcoal/80 dark:text-ivory/80 mt-3 leading-relaxed">
              {listing.unit.property.description}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-white dark:bg-charcoal-800 border border-gold/20">
              <p className="text-[11px] uppercase text-charcoal/60 dark:text-ivory/60">Monthly Rent</p>
              <p className="text-lg font-bold text-forest dark:text-gold">{formatINR(listing.askingRentInr)}</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-charcoal-800 border border-gold/20">
              <p className="text-[11px] uppercase text-charcoal/60 dark:text-ivory/60">Security Deposit</p>
              <p className="text-lg font-bold">{formatINR(listing.depositInr)}</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-charcoal-800 border border-gold/20">
              <p className="text-[11px] uppercase text-charcoal/60 dark:text-ivory/60">Configuration</p>
              <p className="text-lg font-bold">
                {listing.unit.bhk} BHK · {listing.unit.areaSqFt} ft²
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-charcoal-800 border border-gold/20">
              <p className="text-[11px] uppercase text-charcoal/60 dark:text-ivory/60">Unit Status</p>
              <p className="text-lg font-bold text-emerald">{listing.unit.status}</p>
            </div>
          </div>

          <section className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-4"><h2 className="font-serif text-xl font-bold">Property overview</h2><p className="text-sm leading-relaxed">{listing.summary}</p><dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">{[['Bathrooms',listing.unit.bathrooms],['Floor',listing.unit.floor],['Furnishing',listing.unit.furnishing],['Available from',new Date(listing.availableFrom).toLocaleDateString('en-IN',{dateStyle:'medium',timeZone:'UTC'})],['Unit',listing.unit.unitNumber],['State',listing.unit.property.state]].map(([label,value])=><div key={label}><dt className="text-xs text-charcoal/60 dark:text-ivory/70">{label}</dt><dd className="font-semibold mt-1">{value}</dd></div>)}</dl><a href={'https://www.openstreetmap.org/search?query='+encodeURIComponent(listing.unit.property.locality+', '+listing.unit.property.city+', India')} target="_blank" rel="noreferrer" className="inline-flex text-sm font-semibold text-forest dark:text-gold hover:underline">Explore locality on OpenStreetMap ↗</a></section><section className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25"><h2 className="font-serif text-xl font-bold">Estimated move-in budget</h2><p className="text-xs mt-2 text-charcoal/70 dark:text-ivory/70">First month rent plus stated deposit, excluding utilities and other charges.</p><div className="mt-4 flex justify-between gap-4 text-sm"><span>Rent + deposit</span><strong className="text-xl text-forest dark:text-gold">{formatINR(Number(listing.askingRentInr)+Number(listing.depositInr))}</strong></div></section>
          <div>
            <h2 className="font-serif text-xl font-bold mb-3">Amenities &amp; Specifications</h2>
            <div className="flex flex-wrap gap-2">
              {listing.unit.property.amenities.map((a) => (
                <span
                  key={a}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-forest/10 dark:bg-emerald/20 text-forest dark:text-ivory text-xs font-medium"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald" />
                  {a}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Action Panel */}
        <div className="lg:col-span-5">
          <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/30 shadow-lg space-y-5">
            <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-ivory-100 dark:bg-charcoal">
              <button
                onClick={() => setTab('apply')}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 ${
                  tab === 'apply' ? 'bg-forest text-ivory' : 'text-charcoal/70 dark:text-ivory/70'
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> Apply
              </button>
              <button
                onClick={() => setTab('visit')}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 ${
                  tab === 'visit' ? 'bg-forest text-ivory' : 'text-charcoal/70 dark:text-ivory/70'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" /> Visit
              </button>
              <button
                onClick={() => setTab('inquiry')}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 ${
                  tab === 'inquiry' ? 'bg-forest text-ivory' : 'text-charcoal/70 dark:text-ivory/70'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" /> Inquire
              </button>
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-xl text-xs font-medium ${
                  feedback.type === 'ok'
                    ? 'bg-emerald/15 text-emerald-600 dark:text-emerald-400 border border-emerald/30'
                    : 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30'
                }`}
              >
                {feedback.msg}
              </div>
            )}

            {tab === 'apply' && (
              <form onSubmit={handleApply} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Preferred Move-in Date</label>
                  <input
                    type="date"
                    required
                    value={moveInDate}
                    onChange={(e) => setMoveInDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Term (Months)</label>
                    <input
                      type="number"
                      min={3}
                      max={60}
                      required
                      value={leaseTermMonths}
                      onChange={(e) => setLeaseTermMonths(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Monthly Income (INR)</label>
                    <input
                      type="number"
                      min={10000}
                      required
                      value={monthlyIncome}
                      onChange={(e) => setMonthlyIncome(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Employment / Organization</label>
                  <input
                    type="text"
                    required
                    value={employmentInfo}
                    onChange={(e) => setEmploymentInfo(e.target.value)}
                    placeholder="e.g., VP Engineering, Bengaluru Tech Ltd"
                    className="w-full px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-forest text-ivory font-semibold text-sm hover:bg-emerald transition-colors"
                >
                  Submit Rental Application
                </button>
              </form>
            )}

            {tab === 'visit' && (
              <form onSubmit={handleVisit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    required
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Notes</label>
                  <textarea
                    rows={3}
                    value={visitNotes}
                    onChange={(e) => setVisitNotes(e.target.value)}
                    placeholder="Preferred walkthrough focus..."
                    className="w-full px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-forest text-ivory font-semibold text-sm hover:bg-emerald transition-colors"
                >
                  Schedule Site Visit
                </button>
              </form>
            )}

            {tab === 'inquiry' && (
              <form onSubmit={handleInquiry} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Message to Broker</label>
                  <textarea
                    rows={4}
                    required
                    minLength={5}
                    value={inquiryMsg}
                    onChange={(e) => setInquiryMsg(e.target.value)}
                    placeholder="Ask about lease terms, parking, or furnishing..."
                    className="w-full px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-forest text-ivory font-semibold text-sm hover:bg-emerald transition-colors"
                >
                  Send Inquiry
                </button>
              </form>
            )}

            <p className="text-[11px] text-charcoal/60 dark:text-ivory/60 flex items-center gap-1.5 pt-2 border-t border-gold/15">
              <Shield className="w-3.5 h-3.5 text-gold shrink-0" />
              Applications do not reserve or activate a lease until owner approval and sandbox e-signature are completed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
