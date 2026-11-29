'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Shield, Users } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function AdminPortalPage() {
  const section = usePathname().split('/')[3] || 'overview';
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState('');
  const [actionError, setActionError] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const { user } = useAuth();
  const authorized = user?.role === 'ADMIN';

  const { data: users = [], isPending: usersPending, isError: usersError, refetch: reloadUsers } = useQuery({
    queryKey: ['admin-users', user?.id],
    enabled: authorized,
    queryFn: () =>
      apiFetch<Array<{ id: string; fullName: string; email: string; role: string; isActive: boolean }>>('/admin/users'),
  });

  const { data: logs = [], isPending: logsPending, isError: logsError, refetch: reloadLogs } = useQuery({
    queryKey: ['admin-audit-logs', user?.id],
    enabled: authorized,
    queryFn: () =>
      apiFetch<Array<{ id: string; action: string; entityType: string; entityId: string; createdAt: string; actor?: { fullName: string } }>>('/audit-logs'),
  });

  const toggleUser = async (id: string, isActive: boolean) => {
    if (pendingId || id === user?.id) return;
    setPendingId(id);
    setActionError('');
    setMsg('');
    try {
      await apiFetch(`/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive }) });
      setMsg('User status updated.');
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to update account.');
    } finally { setPendingId(null); }
  };

  return (
    <PortalShell
      title="Administrator Governance Console"
      subtitle="System-wide RBAC user directory, account governance, and immutable audit trail."
      allowedRoles={['ADMIN']}
    >
      {section === 'overview' && <div className="grid grid-cols-2 md:grid-cols-2 gap-3"><Link href="/portal/admin/users" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Users</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{users.length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link><Link href="/portal/admin/audit" className="block p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 hover:border-gold transition-colors"><p className="text-xs text-charcoal/70 dark:text-ivory/70">Audit events</p><p className="mt-2 text-2xl font-serif font-bold text-forest dark:text-gold">{logs.length}</p><span className="text-xs text-emerald dark:text-gold">View details →</span></Link></div>}
      {msg && (
        <div className="p-3 rounded-xl bg-emerald/15 border border-emerald/30 text-xs font-semibold">{msg}</div>
      )}

      {actionError && <p role="alert" className="p-3 rounded-xl border border-red-500/30 text-red-600 dark:text-red-400">{actionError}</p>}
      <div className={section === 'overview' ? "grid lg:grid-cols-2 gap-6" : "grid grid-cols-1 gap-6"}>
        {(section === 'overview' || section === 'users') && (
        <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-4">
          <h2 className="font-serif text-xl font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-gold" /> User Directory
          </h2>
          <div className="space-y-2.5">
            {usersPending ? <p role="status" className="text-sm">Loading users…</p> : usersError ? <div role="alert" className="space-y-2 text-sm"><p>Unable to load user directory.</p><button onClick={() => void reloadUsers()} className="underline">Retry users</button></div> : users.length === 0 ? <p className="text-sm">No users found.</p> : null}
            {users.map((u) => (
              <div key={u.id} className="p-3 rounded-xl border border-gold/20 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold">{u.fullName}</p>
                  <p className="text-charcoal/60 dark:text-ivory/60">
                    {u.email} · <span className="text-gold-dark dark:text-gold font-semibold">{u.role}</span>
                  </p>
                </div>
                <button
                  onClick={() => void toggleUser(u.id, !u.isActive)}
                  disabled={pendingId !== null || u.id === user?.id}
                  title={u.id === user?.id ? 'Your own account cannot be disabled here' : undefined}
                  className={`px-3 py-1 rounded-lg font-semibold disabled:opacity-50 ${
                    u.isActive ? 'bg-emerald/15 text-emerald' : 'bg-red-500/15 text-red-600'
                  }`}
                >
                  {u.isActive ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
        )}

        {(section === 'overview' || section === 'audit') && (
        <div className="p-6 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/25 space-y-4">
          <h2 className="font-serif text-xl font-bold flex items-center gap-2">
            <Shield className="w-5 h-5 text-gold" /> Security &amp; Lifecycle Audit Logs
          </h2>
          <div className="space-y-2 max-h-[420px] overflow-y-auto">
            {logsPending ? <p role="status" className="text-sm">Loading audit logs…</p> : logsError ? <div role="alert" className="space-y-2 text-sm"><p>Unable to load audit logs.</p><button onClick={() => void reloadLogs()} className="underline">Retry audit logs</button></div> : logs.length === 0 ? <p className="text-sm">No audit events found.</p> : null}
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
        )}
      </div>
    </PortalShell>
  );
}
