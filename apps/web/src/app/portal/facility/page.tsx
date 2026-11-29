'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Wrench } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { apiFetch, formatINR } from '@/lib/api';

interface MaintenanceItem {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  estimatedCostInr: string | null;
  property: { name: string; city: string };
  unit: { unitNumber: string };
  reporter: { fullName: string };
}

export default function FacilityPortalPage() {
  const section = usePathname().split('/')[3] || 'overview';
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState('');

  const { data: tickets = [] } = useQuery({
    queryKey: ['facility-tickets'],
    queryFn: () => apiFetch<MaintenanceItem[]>('/maintenance'),
  });

  const visibleTickets = tickets.filter(t => section === 'active' ? !['RESOLVED','CLOSED'].includes(t.status) : section === 'resolved' ? ['RESOLVED','CLOSED'].includes(t.status) : true);

  const transition = async (id: string, status: string) => {
    try {
      await apiFetch(`/maintenance/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMsg(`Ticket updated to ${status}`);
      queryClient.invalidateQueries({ queryKey: ['facility-tickets'] });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Transition failed');
    }
  };

  return (
    <PortalShell
      title="Facility Operations Center"
      subtitle="Manage work orders, technician assignments, and SLA resolution across all properties."
      allowedRoles={['FACILITY_MANAGER', 'ADMIN']}
    >
      {section === 'overview' && <div className="grid grid-cols-2 md:grid-cols-3 gap-3"><Link href="/portal/facility/work-orders" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">All work orders</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{tickets.length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link><Link href="/portal/facility/active" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Active tickets</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{tickets.filter(t => !['RESOLVED','CLOSED'].includes(t.status)).length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link><Link href="/portal/facility/resolved" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Resolved / closed</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{tickets.filter(t => ['RESOLVED','CLOSED'].includes(t.status)).length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link></div>}
      {msg && (
        <div className="p-3 rounded-xl bg-emerald/15 border border-emerald/30 text-xs font-semibold">{msg}</div>
      )}

      <div className="space-y-4">
        {visibleTickets.map((t) => (
          <div
            key={t.id}
            className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-gold" />
                <h3 className="font-serif text-lg font-bold">{t.title}</h3>
                <span className="px-2 py-0.5 rounded-full bg-gold/20 text-[11px] font-semibold">{t.priority}</span>
              </div>
              <p className="text-xs text-charcoal/70 dark:text-ivory/70">{t.description}</p>
              <p className="text-xs text-emerald">
                {t.property.name} ({t.property.city}) · Unit {t.unit.unitNumber} · Reported by {t.reporter.fullName}
                {t.estimatedCostInr ? ` · Est: ${formatINR(t.estimatedCostInr)}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="px-3 py-1 rounded-full bg-forest/15 text-forest dark:text-gold text-xs font-semibold">
                {t.status}
              </span>
              {t.status === 'OPEN' && (
                <button
                  onClick={() => transition(t.id, 'ASSIGNED')}
                  className="px-3 py-1.5 rounded-lg bg-forest text-ivory text-xs font-semibold"
                >
                  Assign
                </button>
              )}
              {t.status === 'ASSIGNED' && (
                <button
                  onClick={() => transition(t.id, 'IN_PROGRESS')}
                  className="px-3 py-1.5 rounded-lg bg-forest text-ivory text-xs font-semibold"
                >
                  Start Work
                </button>
              )}
              {t.status === 'IN_PROGRESS' && (
                <button
                  onClick={() => transition(t.id, 'RESOLVED')}
                  className="px-3 py-1.5 rounded-lg bg-emerald text-ivory text-xs font-semibold"
                >
                  Resolve
                </button>
              )}
              {t.status === 'RESOLVED' && (
                <button
                  onClick={() => transition(t.id, 'CLOSED')}
                  className="px-3 py-1.5 rounded-lg bg-charcoal text-ivory text-xs font-semibold"
                >
                  Close
                </button>
              )}
            </div>
          </div>
        ))}
        {visibleTickets.length === 0 && <p className="text-sm text-charcoal/60 dark:text-ivory/70">No maintenance tickets in queue.</p>}
      </div>
    </PortalShell>
  );
}
