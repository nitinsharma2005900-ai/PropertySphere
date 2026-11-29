'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Building, CheckCircle2, Download, FileSignature, Plus, TrendingUp } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { API_BASE, apiFetch, formatINR } from '@/lib/api';

interface PortfolioResponse {
  summary: {
    totalProperties: number;
    totalUnits: number;
    occupiedUnits: number;
    availableUnits: number;
    totalValuationInr: number;
    annualRentRollInr: number;
    collectedInr: number;
    arrearsInr: number;
    maintenanceCostInr: number;
  };
  analytics: {
    source: string;
    occupancy_rate_pct?: number;
    gross_rental_yield_pct?: number;
    net_rental_yield_pct?: number;
    estimated_income_valuation_inr?: number;
  };
}

interface ApplicationItem {
  id: string;
  status: string;
  moveInDate: string;
  leaseTermMonths: number;
  monthlyIncomeInr: string;
  employmentInfo: string;
  applicant: { fullName: string; email: string };
  unit: { id: string; unitNumber: string; monthlyRentInr: string; property: { name: string } };
}

interface LeaseItem {
  id: string;
  status: string;
  esignStatus: string;
  startDate: string;
  endDate: string;
  monthlyRentInr: string;
  tenant: { fullName: string };
  unit: { unitNumber: string; property: { name: string } };
}

export default function OwnerPortalPage() {
  const section = usePathname().split('/')[3] || 'overview';
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState('');
  const [showNewProp, setShowNewProp] = useState(false);
  const [propForm, setPropForm] = useState({
    name: '',
    propertyType: 'APARTMENT',
    address: '',
    locality: '',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400050',
    latitude: 19.0607,
    longitude: 72.8265,
    description: 'Luxury boutique residential tower.',
    valuationInr: 120000000,
  });

  const { data: portfolio } = useQuery({
    queryKey: ['owner-portfolio'],
    queryFn: () => apiFetch<PortfolioResponse>('/analytics/portfolio'),
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['owner-applications'],
    queryFn: () => apiFetch<ApplicationItem[]>('/lifecycle/applications'),
  });

  const { data: leases = [] } = useQuery({
    queryKey: ['owner-leases'],
    queryFn: () => apiFetch<LeaseItem[]>('/leases'),
  });

  const propertyQuery = useQuery({ queryKey: ['owner-properties'], queryFn: () => apiFetch<{ items: Array<{id:string;name:string;city:string;locality:string;units:Array<{id:string;unitNumber:string;status:string;monthlyRentInr:string}>}> }>('/properties'), enabled: section === 'properties' });
  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['owner-properties'] });
    queryClient.invalidateQueries({ queryKey: ['owner-portfolio'] });
    queryClient.invalidateQueries({ queryKey: ['owner-applications'] });
    queryClient.invalidateQueries({ queryKey: ['owner-leases'] });
  };

  const handleCreateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/properties', { method: 'POST', body: JSON.stringify(propForm) });
      setMsg('Property added to portfolio.');
      setShowNewProp(false);
      refreshAll();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to create property');
    }
  };

  const updateAppStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/lifecycle/applications/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMsg(`Application ${status}.`);
      refreshAll();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const createDraftLease = async (app: ApplicationItem) => {
    const start = new Date(app.moveInDate);
    const end = new Date(start);
    end.setMonth(end.getMonth() + app.leaseTermMonths);
    try {
      await apiFetch('/leases/from-application', {
        method: 'POST',
        body: JSON.stringify({
          applicationId: app.id,
          startDate: start.toISOString(),
          endDate: end.toISOString(),
        }),
      });
      setMsg('Draft lease created.');
      refreshAll();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to create lease');
    }
  };

  const sendEsign = async (leaseId: string) => {
    try {
      await apiFetch(`/leases/${leaseId}/send-esign`, { method: 'POST' });
      setMsg('Sandbox e-signature envelope sent to tenant.');
      refreshAll();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to send e-sign');
    }
  };

  const activateLease = async (leaseId: string) => {
    try {
      await apiFetch(`/leases/${leaseId}/activate`, { method: 'POST' });
      setMsg('Lease activated & rent schedules generated!');
      refreshAll();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Activation blocked');
    }
  };

  const chartData = [
    { name: 'Annual Rent Roll', amount: portfolio?.summary.annualRentRollInr ?? 0 },
    { name: 'Collected', amount: portfolio?.summary.collectedInr ?? 0 },
    { name: 'Arrears', amount: portfolio?.summary.arrearsInr ?? 0 },
    { name: 'Maintenance', amount: portfolio?.summary.maintenanceCostInr ?? 0 },
  ];

  return (
    <PortalShell
      title="Owner Portfolio Command"
      subtitle="Real-time yield analytics, property & unit registry, application approvals, and concurrency-safe lease activation."
      allowedRoles={['OWNER', 'ADMIN']}
    >
      {section === 'properties' && <section className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-3"><h2 className="font-serif text-xl font-bold">Property &amp; Unit Registry</h2>{propertyQuery.isPending ? <p>Loading properties…</p> : propertyQuery.isError ? <p role="alert">Unable to load properties. <button className="underline" onClick={() => void propertyQuery.refetch()}>Retry</button></p> : propertyQuery.data?.items.length ? propertyQuery.data.items.map(p => <article key={p.id} className="p-4 rounded-xl border border-gold/25"><h3 className="font-semibold">{p.name}</h3><p className="text-xs text-charcoal/60 dark:text-ivory/70">{p.locality}, {p.city}</p>{p.units.map(u => <div key={u.id} className="flex flex-wrap justify-between gap-2 pt-3 text-sm"><span>Unit {u.unitNumber} · {u.status}</span><span>{formatINR(u.monthlyRentInr)}/mo</span></div>)}</article>) : <p>No properties yet. Use Add Property to get started.</p>}</section>}
      {msg && (
        <div className="p-3 rounded-xl bg-forest/10 border border-forest/30 text-forest dark:text-gold text-xs font-semibold">
          {msg}
        </div>
      )}

      {/* Bento KPIs */}
        {(section === 'overview' || section === 'properties' || section === 'finance') && (
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25">
          <p className="text-xs text-charcoal/60 dark:text-ivory/60">Portfolio Valuation</p>
          <p className="text-2xl font-serif font-bold text-forest dark:text-gold mt-1">
            {formatINR(portfolio?.summary.totalValuationInr)}
          </p>
          <p className="text-[11px] text-emerald mt-1">
            {portfolio?.summary.totalProperties ?? 0} Properties · {portfolio?.summary.totalUnits ?? 0} Units
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25">
          <p className="text-xs text-charcoal/60 dark:text-ivory/60">Occupancy &amp; Yield</p>
          <p className="text-2xl font-serif font-bold mt-1">
            {portfolio?.analytics?.occupancy_rate_pct ?? 0}% Occupied
          </p>
          <p className="text-[11px] text-emerald mt-1 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            Gross Yield: {portfolio?.analytics?.gross_rental_yield_pct ?? 0}% ({portfolio?.analytics?.source})
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25">
          <p className="text-xs text-charcoal/60 dark:text-ivory/60">Collected vs Arrears</p>
          <p className="text-2xl font-serif font-bold text-emerald mt-1">
            {formatINR(portfolio?.summary.collectedInr)}
          </p>
          <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
            Overdue Arrears: {formatINR(portfolio?.summary.arrearsInr)}
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-forest text-ivory flex flex-col justify-between">
          <div>
            <p className="text-xs text-gold">Quick Actions</p>
            <p className="text-sm font-semibold mt-1">Manage Assets &amp; Exports</p>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            <button
              onClick={() => setShowNewProp(!showNewProp)}
              className="px-3 py-1.5 rounded-lg bg-gold text-charcoal text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Property
            </button>
            <a
              href={`${API_BASE}/api/v1/finance/payments/export/csv`}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg bg-white/15 text-ivory text-xs font-semibold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </a>
          </div>
        </div>
      </div>
        )}

      {(section === 'overview' || section === 'properties') && (<>
      {showNewProp && (
        <form
          onSubmit={handleCreateProperty}
          className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/30 grid sm:grid-cols-3 gap-4"
        >
          <input
            required
            placeholder="Property Name"
            value={propForm.name}
            onChange={(e) => setPropForm({ ...propForm, name: e.target.value })}
            className="px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
          />
          <input
            required
            placeholder="Address"
            value={propForm.address}
            onChange={(e) => setPropForm({ ...propForm, address: e.target.value })}
            className="px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
          />
          <input
            required
            placeholder="Locality"
            value={propForm.locality}
            onChange={(e) => setPropForm({ ...propForm, locality: e.target.value })}
            className="px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
          />
          <input
            required
            placeholder="City"
            value={propForm.city}
            onChange={(e) => setPropForm({ ...propForm, city: e.target.value })}
            className="px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
          />
          <input
            required
            type="number"
            placeholder="Valuation (INR)"
            value={propForm.valuationInr}
            onChange={(e) => setPropForm({ ...propForm, valuationInr: Number(e.target.value) })}
            className="px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-forest text-ivory text-sm font-semibold">
            Save Property
          </button>
        </form>
      )}
      </>)}

      {/* Financial Chart */}
        {(section === 'overview' || section === 'finance') && (
      <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25">
        <h2 className="font-serif text-xl font-bold mb-4">Financial Performance (INR)</h2>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="amount" fill="#064E3B" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
        )}

      {/* Applications & Leases */}
      <div className={section === 'overview' ? "grid lg:grid-cols-2 gap-6" : "grid grid-cols-1 gap-6"}>
        {(section === 'overview' || section === 'applications') && (
        <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-4">
          <h2 className="font-serif text-xl font-bold flex items-center gap-2">
            <Building className="w-5 h-5 text-gold" /> Rental Applications
          </h2>
          {applications.map((app) => (
            <div key={app.id} className="p-4 rounded-xl border border-gold/20 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold text-sm">{app.applicant.fullName}</p>
                  <p className="text-xs text-charcoal/60 dark:text-ivory/60">
                    {app.unit.property.name} · Unit {app.unit.unitNumber} · Income: {formatINR(app.monthlyIncomeInr)}/mo
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-gold/20 text-xs font-semibold">{app.status}</span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {(app.status === 'SUBMITTED' || app.status === 'UNDER_REVIEW') && (
                  <>
                    <button
                      onClick={() => updateAppStatus(app.id, 'APPROVED')}
                      className="px-3 py-1 rounded-lg bg-emerald text-ivory text-xs font-semibold"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => updateAppStatus(app.id, 'REJECTED')}
                      className="px-3 py-1 rounded-lg bg-red-600 text-ivory text-xs font-semibold"
                    >
                      Reject
                    </button>
                  </>
                )}
                {app.status === 'APPROVED' && (
                  <button
                    onClick={() => createDraftLease(app)}
                    className="px-3 py-1 rounded-lg bg-forest text-ivory text-xs font-semibold"
                  >
                    Create Draft Lease
                  </button>
                )}
              </div>
            </div>
          ))}
          {applications.length === 0 && <p className="text-xs text-charcoal/60 dark:text-ivory/70">No applications yet.</p>}
        </div>
        )}

        {(section === 'overview' || section === 'leases') && (
        <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-4">
          <h2 className="font-serif text-xl font-bold flex items-center gap-2">
            <FileSignature className="w-5 h-5 text-gold" /> Leases &amp; Activation
          </h2>
          {leases.map((l) => (
            <div key={l.id} className="p-4 rounded-xl border border-gold/20 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold text-sm">
                    {l.unit.property.name} · Unit {l.unit.unitNumber}
                  </p>
                  <p className="text-xs text-charcoal/60 dark:text-ivory/60">
                    Tenant: {l.tenant.fullName} · {formatINR(l.monthlyRentInr)}/mo · E-Sign: {l.esignStatus}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-forest/15 text-forest dark:text-gold text-xs font-semibold">
                  {l.status}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {l.status === 'DRAFT' && (
                  <button
                    onClick={() => sendEsign(l.id)}
                    className="px-3 py-1 rounded-lg bg-gold text-charcoal text-xs font-semibold"
                  >
                    Send E-Sign
                  </button>
                )}
                {l.status === 'PENDING_SIGNATURE' && (
                  <button
                    onClick={() => activateLease(l.id)}
                    className="px-3 py-1 rounded-lg bg-forest text-ivory text-xs font-semibold flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Activate Lease
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        )}
      </div>
    </PortalShell>
  );
}
