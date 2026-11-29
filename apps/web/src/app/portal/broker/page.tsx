'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Kanban, MessageSquare, FileText } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { apiFetch, formatINR } from '@/lib/api';

export default function BrokerPortalPage() {
  const section = usePathname().split('/')[3] || 'overview';
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState('');

  const { data: inquiries = [] } = useQuery({
    queryKey: ['broker-inquiries'],
    queryFn: () => apiFetch<Array<{ id: string; message: string; status: string; prospect: { fullName: string }; listing: { title: string } }>>('/lifecycle/inquiries'),
  });

  const { data: visits = [] } = useQuery({
    queryKey: ['broker-visits'],
    queryFn: () => apiFetch<Array<{ id: string; scheduledAt: string; status: string; prospect: { fullName: string }; unit: { unitNumber: string; property: { name: string } } }>>('/lifecycle/visits'),
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['broker-apps'],
    queryFn: () => apiFetch<Array<{ id: string; status: string; monthlyIncomeInr: string; applicant: { fullName: string }; unit: { unitNumber: string; property: { name: string } } }>>('/lifecycle/applications'),
  });

  const advanceInquiry = async (id: string, status: string) => {
    try { await apiFetch(`/lifecycle/inquiries/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setFeedback(`Inquiry moved to ${status}`);
    queryClient.invalidateQueries({ queryKey: ['broker-inquiries'] }); } catch (error) { setFeedback(error instanceof Error ? error.message : 'Unable to update inquiry'); }
  };

  const advanceVisit = async (id: string, status: string) => {
    try { await apiFetch(`/lifecycle/visits/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setFeedback(`Site visit marked ${status}`);
    queryClient.invalidateQueries({ queryKey: ['broker-visits'] }); } catch (error) { setFeedback(error instanceof Error ? error.message : 'Unable to update visit'); }
  };

  return (
    <PortalShell
      title="Broker CRM & Deal Pipeline"
      subtitle="Kanban deal flow across Inquiries, Site Visits, and Tenant Applications."
      allowedRoles={['BROKER', 'ADMIN']}
    >
      {section === 'overview' && <div className="grid grid-cols-2 md:grid-cols-3 gap-3"><Link href="/portal/broker/inquiries" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Inquiries</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{inquiries.length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link><Link href="/portal/broker/visits" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Site visits</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{visits.length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link><Link href="/portal/broker/applications" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Applications</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{applications.length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link></div>}
      {feedback && (
        <div className="p-3 rounded-xl bg-emerald/15 border border-emerald/30 text-xs font-semibold">{feedback}</div>
      )}

      {/* 3-Column CRM Kanban */}
      <div className={section === 'overview' ? "grid lg:grid-cols-3 gap-6" : "grid grid-cols-1 gap-6"}>
        {(section === 'overview' || section === 'inquiries') && (
        <div className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-3">
          <div className="flex items-center justify-between border-b border-gold/20 pb-2">
            <h2 className="font-serif text-lg font-bold flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-gold" /> Inquiries
            </h2>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-forest/15 text-forest dark:text-gold">
              {inquiries.length}
            </span>
          </div>
          {inquiries.map((inq) => (
            <div key={inq.id} className="p-3.5 rounded-xl border border-gold/20 space-y-2">
              <p className="text-xs font-bold">{inq.prospect.fullName}</p>
              <p className="text-[11px] text-emerald">{inq.listing.title}</p>
              <p className="text-xs text-charcoal/70 dark:text-ivory/70">{inq.message}</p>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-semibold text-gold-dark dark:text-gold">{inq.status}</span>
                {inq.status === 'NEW' && (
                  <button
                    onClick={() => advanceInquiry(inq.id, 'CONTACTED')}
                    className="px-2.5 py-1 rounded-lg bg-forest text-ivory text-[11px] font-semibold"
                  >
                    Mark Contacted
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        )}

        {(section === 'overview' || section === 'visits') && (
        <div className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-3">
          <div className="flex items-center justify-between border-b border-gold/20 pb-2">
            <h2 className="font-serif text-lg font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gold" /> Site Visits
            </h2>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-forest/15 text-forest dark:text-gold">
              {visits.length}
            </span>
          </div>
          {visits.map((v) => (
            <div key={v.id} className="p-3.5 rounded-xl border border-gold/20 space-y-2">
              <p className="text-xs font-bold">{v.prospect.fullName}</p>
              <p className="text-[11px] text-emerald">
                {v.unit.property.name} · {v.unit.unitNumber}
              </p>
              <p className="text-[11px] text-charcoal/60 dark:text-ivory/60">
                {new Date(v.scheduledAt).toLocaleString()}
              </p>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold">{v.status}</span>
                {v.status === 'SCHEDULED' && (
                  <button
                    onClick={() => advanceVisit(v.id, 'COMPLETED')}
                    className="px-2.5 py-1 rounded-lg bg-emerald text-ivory text-[11px] font-semibold"
                  >
                    Complete Visit
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        )}

        {(section === 'overview' || section === 'applications') && (
        <div className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-3">
          <div className="flex items-center justify-between border-b border-gold/20 pb-2">
            <h2 className="font-serif text-lg font-bold flex items-center gap-2">
              <FileText className="w-4 h-4 text-gold" /> Applications
            </h2>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-forest/15 text-forest dark:text-gold">
              {applications.length}
            </span>
          </div>
          {applications.map((a) => (
            <div key={a.id} className="p-3.5 rounded-xl border border-gold/20 space-y-1.5">
              <p className="text-xs font-bold">{a.applicant.fullName}</p>
              <p className="text-[11px] text-emerald">
                {a.unit.property.name} · {a.unit.unitNumber}
              </p>
              <p className="text-[11px]">Income: {formatINR(a.monthlyIncomeInr)}/mo</p>
              <span className="inline-block px-2 py-0.5 rounded-full bg-gold/20 text-[11px] font-semibold">
                {a.status}
              </span>
            </div>
          ))}
        </div>
        )}
      </div>
    </PortalShell>
  );
}
