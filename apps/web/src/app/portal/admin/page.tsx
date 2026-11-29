'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Shield, Users } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { apiFetch } from '@/lib/api';

export default function AdminPortalPage() {
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState('');

  const { data: users = [] } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () =>
      apiFetch<Array<{ id: string; fullName: string; email: string; role: string; isActive: boolean }>>('/admin/users'),
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () =>
      apiFetch<Array<{ id: string; action: string; entityType: string; entityId: string; createdAt: string; actor?: { fullName: string } }>>('/audit-logs'),
  });

  const toggleUser = async (id: string, isActive: boolean) => {
    await apiFetch(`/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
    setMsg(`User status updated.`);
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
  };

  return (
    <PortalShell
      title="Administrator Governance Console"
      subtitle="System-wide RBAC user directory, account governance, and immutable audit trail."
      allowedRoles={['ADMIN']}
    >
      {msg && (
        <div className="p-3 rounded-xl bg-emerald/15 border border-emerald/30 text-xs font-semibold">{msg}</div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-4">
          <h2 className="font-serif text-xl font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-gold" /> User Directory
          </h2>
          <div className="space-y-2.5">
            {users.map((u) => (
              <div key={u.id} className="p-3 rounded-xl border border-gold/20 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold">{u.fullName}</p>
                  <p className="text-charcoal/60 dark:text-ivory/60">
                    {u.email} · <span className="text-gold-dark dark:text-gold font-semibold">{u.role}</span>
                  </p>
                </div>
                <button
                  onClick={() => toggleUser(u.id, !u.isActive)}
                  className={`px-3 py-1 rounded-lg font-semibold ${
                    u.isActive ? 'bg-emerald/15 text-emerald' : 'bg-red-500/15 text-red-600'
                  }`}
                >
                  {u.isActive ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-4">
          <h2 className="font-serif text-xl font-bold flex items-center gap-2">
            <Shield className="w-5 h-5 text-gold" /> Security &amp; Lifecycle Audit Logs
          </h2>
          <div className="space-y-2 max-h-[420px] overflow-y-auto">
            {logs.map((l) => (
              <div key={l.id} className="p-3 rounded-xl border border-gold/15 text-xs">
                <div className="flex justify-between">
                  <span className="font-bold text-forest dark:text-gold">{l.action}</span>
                  <span className="text-charcoal/50 dark:text-ivory/50">
                    {new Date(l.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-charcoal/70 dark:text-ivory/70 mt-0.5">
                  {l.entityType} ({l.entityId.slice(0, 8)}...) · Actor: {l.actor?.fullName ?? 'System'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PortalShell>
  );
}
