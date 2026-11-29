'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Download, FileSignature, FileText, Wrench } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { API_BASE, apiFetch, formatINR } from '@/lib/api';

interface LeaseItem {
  id: string;
  unitId: string;
  status: string;
  esignStatus: string;
  startDate: string;
  endDate: string;
  monthlyRentInr: string;
  depositInr: string;
  unit: { unitNumber: string; property: { name: string; city: string } };
  rentSchedules: Array<{
    id: string;
    periodMonth: string;
    dueDate: string;
    amountInr: string;
    paidAmountInr: string;
    lateFeeInr: string;
    status: string;
  }>;
}

export default function TenantPortalPage() {
  const section = usePathname().split('/')[3] || 'overview';
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState('');
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketCat, setTicketCat] = useState('HVAC');

  const { data: leases = [] } = useQuery({
    queryKey: ['tenant-leases'],
    queryFn: () => apiFetch<LeaseItem[]>('/leases'),
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['tenant-payments'],
    queryFn: () => apiFetch<Array<{ id: string; amountInr: string; status: string; paymentType: string; paidAt: string | null }>>('/finance/payments'),
  });

  const { data: docs = [] } = useQuery({
    queryKey: ['tenant-docs'],
    queryFn: () => apiFetch<Array<{ id: string; title: string; category: string }>>('/documents'),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['tenant-leases'] });
    queryClient.invalidateQueries({ queryKey: ['tenant-payments'] });
  };

  const completeEsign = async (leaseId: string) => {
    try {
      await apiFetch(`/leases/${leaseId}/complete-esign`, { method: 'POST' });
      setMsg('Sandbox e-signature completed! Owner can now activate your lease.');
      refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'E-sign failed');
    }
  };

  const paySchedule = async (leaseId: string, scheduleId: string, amountInr: number) => {
    try {
      const idemKey = `rent-${scheduleId}-${Date.now()}`;
      const init = await apiFetch<{ payment: { id: string } }>('/finance/payments/initiate', {
        method: 'POST',
        body: JSON.stringify({
          leaseId,
          rentScheduleId: scheduleId,
          amountInr,
          paymentType: 'RENT',
          idempotencyKey: idemKey,
        }),
      });
      await apiFetch(`/finance/payments/${init.payment.id}/confirm-sandbox`, { method: 'POST' });
      setMsg('Sandbox payment succeeded and rent schedule settled!');
      refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Payment failed');
    }
  };

  const downloadSignedDoc = async (docId: string) => {
    try {
      const { url } = await apiFetch<{ url: string }>(`/documents/${docId}/signed-url`);
      window.open(`${API_BASE}${url}`, '_blank');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to generate signed URL');
    }
  };

  const submitMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    const primaryUnitId = leases[0]?.unitId;
    if (!primaryUnitId) {
      setMsg('No active lease unit found to attach maintenance request.');
      return;
    }
    try {
      await apiFetch('/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          unitId: primaryUnitId,
          title: ticketTitle,
          description: ticketDesc,
          category: ticketCat,
          priority: 'MEDIUM',
        }),
      });
      setMsg('Maintenance ticket submitted to Facility Manager.');
      setTicketTitle('');
      setTicketDesc('');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to create ticket');
    }
  };

  return (
    <PortalShell
      title="Active Tenant Home"
      subtitle="Manage your lease agreement, sandbox e-signature, INR rent schedules, receipts, and maintenance requests."
      allowedRoles={['ACTIVE_TENANT', 'PROSPECTIVE_TENANT', 'ADMIN']}
    >
      {section === 'overview' && <div className="grid grid-cols-2 md:grid-cols-3 gap-3"><Link href="/portal/tenant/lease" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Leases</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{leases.length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link><Link href="/portal/tenant/rent" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Rent schedules</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{leases.reduce((sum,l)=>sum+l.rentSchedules.length,0)}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link><Link href="/portal/tenant/receipts" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Payment records</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{payments.length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link></div>}
      {msg && (
        <div className="p-3 rounded-xl bg-emerald/15 border border-emerald/30 text-xs font-semibold">{msg}</div>
      )}

      {(section === 'overview' || section === 'lease' || section === 'rent') && (<>
      {leases.map((lease) => (
        <div key={lease.id} className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-bold">
                {lease.unit.property.name} · Unit {lease.unit.unitNumber}
              </h2>
              <p className="text-xs text-charcoal/60 dark:text-ivory/60">
                {lease.startDate.slice(0, 10)} → {lease.endDate.slice(0, 10)} · Rent: {formatINR(lease.monthlyRentInr)}/mo · Deposit: {formatINR(lease.depositInr)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="px-3 py-1 rounded-full bg-forest/15 text-forest dark:text-gold text-xs font-semibold">
                {lease.status} · E-Sign: {lease.esignStatus}
              </span>
              {lease.status === 'PENDING_SIGNATURE' && lease.esignStatus !== 'SIGNED' && (
                <button
                  onClick={() => completeEsign(lease.id)}
                  className="px-3 py-1 rounded-lg bg-gold text-charcoal text-xs font-semibold flex items-center gap-1"
                >
                  <FileSignature className="w-3.5 h-3.5" /> Sign (Sandbox)
                </button>
              )}
              <a
                href={`${API_BASE}/api/v1/leases/${lease.id}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1 rounded-lg border border-gold/30 text-xs font-semibold flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Lease PDF
              </a>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gold/20 text-charcoal/60 dark:text-ivory/60">
                  <th className="py-2">Period</th>
                  <th className="py-2">Due Date</th>
                  <th className="py-2">Rent + Late Fee</th>
                  <th className="py-2">Paid</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {lease.rentSchedules.map((rs) => {
                  const totalDue = Number(rs.amountInr) + Number(rs.lateFeeInr) - Number(rs.paidAmountInr);
                  return (
                    <tr key={rs.id} className="border-b border-gold/10">
                      <td className="py-2.5 font-semibold">{rs.periodMonth}</td>
                      <td className="py-2.5">{rs.dueDate.slice(0, 10)}</td>
                      <td className="py-2.5">
                        {formatINR(rs.amountInr)}
                        {Number(rs.lateFeeInr) > 0 && (
                          <span className="text-red-500 ml-1">(+{formatINR(rs.lateFeeInr)})</span>
                        )}
                      </td>
                      <td className="py-2.5">{formatINR(rs.paidAmountInr)}</td>
                      <td className="py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            rs.status === 'PAID'
                              ? 'bg-emerald/15 text-emerald'
                              : rs.status === 'OVERDUE'
                                ? 'bg-red-500/15 text-red-600'
                                : 'bg-gold/20 text-gold-dark dark:text-gold'
                          }`}
                        >
                          {rs.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        {rs.status !== 'PAID' && totalDue > 0 && (
                          <button
                            onClick={() => paySchedule(lease.id, rs.id, totalDue)}
                            className="px-3 py-1 rounded-lg bg-forest text-ivory text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-emerald"
                          >
                            <CreditCard className="w-3 h-3" /> Pay {formatINR(totalDue)}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      </>)}

      <div className={section === 'overview' ? "grid lg:grid-cols-2 gap-6" : "grid grid-cols-1 gap-6"}>
        {(section === 'overview' || section === 'maintenance') && (
        <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-4">
          <h2 className="font-serif text-xl font-bold flex items-center gap-2">
            <Wrench className="w-5 h-5 text-gold" /> Raise Maintenance Request
          </h2>
          <form onSubmit={submitMaintenance} className="space-y-3">
            <input
              required
              placeholder="Issue Title (e.g. AC Thermostat Calibration)"
              value={ticketTitle}
              onChange={(e) => setTicketTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
            />
            <select
              value={ticketCat}
              onChange={(e) => setTicketCat(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gold/30 bg-white dark:bg-charcoal text-sm"
            >
              <option value="HVAC">HVAC</option>
              <option value="Plumbing">Plumbing</option>
              <option value="Electrical">Electrical</option>
              <option value="Appliance">Appliance</option>
            </select>
            <textarea
              required
              rows={3}
              placeholder="Describe the issue..."
              value={ticketDesc}
              onChange={(e) => setTicketDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gold/30 bg-transparent text-sm"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-forest text-ivory text-xs font-semibold">
              Submit Ticket
            </button>
          </form>
        </div>
        )}

        {(section === 'overview' || section === 'receipts') && (
        <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-4">
          <h2 className="font-serif text-xl font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-gold" /> Payment Receipts &amp; Private Vault
          </h2>
          <div className="space-y-2">
            {payments.map((p) => (
              <div key={p.id} className="p-3 rounded-xl border border-gold/20 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold">
                    {p.paymentType} · {formatINR(p.amountInr)}
                  </p>
                  <p className="text-charcoal/60 dark:text-ivory/60">{p.status}</p>
                </div>
                <a
                  href={`${API_BASE}/api/v1/finance/payments/${p.id}/receipt`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-lg border border-gold/30 font-semibold flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> Receipt PDF
                </a>
              </div>
            ))}
            {docs.map((d) => (
              <div key={d.id} className="p-3 rounded-xl border border-gold/20 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold">{d.title}</p>
                  <p className="text-charcoal/60 dark:text-ivory/60">{d.category}</p>
                </div>
                <button
                  onClick={() => downloadSignedDoc(d.id)}
                  className="px-2.5 py-1 rounded-lg bg-forest text-ivory font-semibold flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> Expiring URL
                </button>
              </div>
            ))}
          </div>
        </div>
        )}
      </div>
    </PortalShell>
  );
}
