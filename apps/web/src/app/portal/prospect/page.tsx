'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, FileText, Search } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { apiFetch, formatINR } from '@/lib/api';

export default function ProspectPortalPage() {
  const section = usePathname().split('/')[3] || 'overview';
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState('');

  const { data: applications = [] } = useQuery({
    queryKey: ['prospect-apps'],
    queryFn: () => apiFetch<Array<{ id: string; status: string; moveInDate: string; leaseTermMonths: number; unit: { unitNumber: string; monthlyRentInr: string; property: { name: string; city: string } } }>>('/lifecycle/applications'),
  });

  const { data: visits = [] } = useQuery({
    queryKey: ['prospect-visits'],
    queryFn: () => apiFetch<Array<{ id: string; scheduledAt: string; status: string; unit: { unitNumber: string; property: { name: string } } }>>('/lifecycle/visits'),
  });

  const withdrawApp = async (id: string) => {
    try {
      await apiFetch(`/lifecycle/applications/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'WITHDRAWN' }),
      });
      setMsg('Application withdrawn.');
      queryClient.invalidateQueries({ queryKey: ['prospect-apps'] });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to withdraw');
    }
  };

  return (
    <PortalShell
      title="Prospective Tenant Desk"
      subtitle="Track your scheduled site visits, submitted rental applications, and approval progress."
      allowedRoles={['PROSPECTIVE_TENANT', 'ACTIVE_TENANT', 'ADMIN']}
    >
      {section === 'overview' && <div className="grid grid-cols-2 md:grid-cols-2 gap-3"><Link href="/portal/prospect/applications" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Applications</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{applications.length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link><Link href="/portal/prospect/visits" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Site visits</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{visits.length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link></div>}
      <div className="flex justify-between items-center">
        {msg ? <p className="text-xs font-semibold text-emerald">{msg}</p> : <span />}
        <Link
          href="/listings"
          className="px-4 py-2 rounded-xl bg-forest text-ivory text-xs font-semibold flex items-center gap-1.5"
        >
          <Search className="w-3.5 h-3.5" /> Browse More Residences
        </Link>
      </div>

      <div className={section === 'overview' ? "grid md:grid-cols-2 gap-6" : "grid grid-cols-1 gap-6"}>
        {(section === 'overview' || section === 'applications') && (
        <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-4">
          <h2 className="font-serif text-xl font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-gold" /> My Applications
          </h2>
          {applications.map((a) => (
            <div key={a.id} className="p-4 rounded-xl border border-gold/20 space-y-2">
              <div className="flex justify-between">
                <div>
                  <p className="font-semibold text-sm">
                    {a.unit.property.name} · {a.unit.unitNumber}
                  </p>
                  <p className="text-xs text-charcoal/60 dark:text-ivory/60">
                    {a.unit.property.city} · {formatINR(a.unit.monthlyRentInr)}/mo · {a.leaseTermMonths} months
                  </p>
                </div>
                <span className="px-2.5 py-1 h-fit rounded-full bg-gold/20 text-xs font-semibold">{a.status}</span>
              </div>
              {(a.status === 'SUBMITTED' || a.status === 'UNDER_REVIEW') && (
                <button
                  onClick={() => withdrawApp(a.id)}
                  className="text-xs text-red-600 hover:underline font-semibold"
                >
                  Withdraw Application
                </button>
              )}
            </div>
          ))}
          {applications.length === 0 && <p className="text-xs text-charcoal/60 dark:text-ivory/70">No applications submitted yet.</p>}
        </div>
        )}

        {(section === 'overview' || section === 'visits') && (
        <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-4">
          <h2 className="font-serif text-xl font-bold flex items-center gap-2">
            <Calendar className="w-5 h-5 text-gold" /> Scheduled Site Visits
          </h2>
          {visits.map((v) => (
            <div key={v.id} className="p-4 rounded-xl border border-gold/20 flex justify-between items-center">
              <div>
                <p className="font-semibold text-sm">
                  {v.unit.property.name} · {v.unit.unitNumber}
                </p>
                <p className="text-xs text-charcoal/60 dark:text-ivory/60">
                  {new Date(v.scheduledAt).toLocaleString()}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-forest/15 text-forest dark:text-gold text-xs font-semibold">
                {v.status}
              </span>
            </div>
          ))}
          {visits.length === 0 && <p className="text-xs text-charcoal/60 dark:text-ivory/70">No site visits scheduled.</p>}
        </div>
        )}
      </div>
    </PortalShell>
  );
}
