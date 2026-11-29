'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  LayoutDashboard,
  FileText,
  Calendar,
  Wallet,
  ClipboardList,
  Search,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Kanban,
  ShieldAlert,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { UserRole, useAuth } from '@/lib/auth-context';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

const PORTAL_NAV = [
  { href: '/portal/owner', label: 'Owner Portfolio', role: 'OWNER' as UserRole, icon: Building2 },
  { href: '/portal/broker', label: 'Broker CRM', role: 'BROKER' as UserRole, icon: Kanban },
  { href: '/portal/prospect', label: 'Prospect Desk', role: 'PROSPECTIVE_TENANT' as UserRole, icon: UserCheck },
  { href: '/portal/tenant', label: 'Tenant Home', role: 'ACTIVE_TENANT' as UserRole, icon: Check },
  { href: '/portal/facility', label: 'Facility Ops', role: 'FACILITY_MANAGER' as UserRole, icon: Wrench },
  { href: '/portal/admin', label: 'Admin Console', role: 'ADMIN' as UserRole, icon: Users },
];

const MODULES: Record<string, Array<[string, string]>> = {
  "owner": [
    [
      "properties",
      "Properties & Units"
    ],
    [
      "applications",
      "Applications"
    ],
    [
      "leases",
      "Leases"
    ],
    [
      "finance",
      "Finance & Analytics"
    ]
  ],
  "broker": [
    [
      "inquiries",
      "Inquiries"
    ],
    [
      "visits",
      "Site Visits"
    ],
    [
      "applications",
      "Applications"
    ]
  ],
  "prospect": [
    [
      "applications",
      "My Applications"
    ],
    [
      "visits",
      "Site Visits"
    ]
  ],
  "tenant": [
    [
      "lease",
      "My Lease"
    ],
    [
      "rent",
      "Rent & Payments"
    ],
    [
      "maintenance",
      "Maintenance"
    ],
    [
      "receipts",
      "Receipts & Documents"
    ]
  ],
  "facility": [
    [
      "work-orders",
      "All Work Orders"
    ],
    [
      "active",
      "Active Tickets"
    ],
    [
      "resolved",
      "Resolved Tickets"
    ]
  ],
  "admin": [
    [
      "users",
      "User Management"
    ],
    [
      "audit",
      "Audit Logs"
    ]
  ]
};

export function PortalShell({
  title,
  subtitle,
  allowedRoles,
  children,
}: {
  title: string;
  subtitle: string;
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [collapsed, setCollapsed] = useState(false);

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch<NotificationItem[]>('/notifications'),
    enabled: !!user,
  });

  const markRead = async (id: string) => {
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto p-10 space-y-4">
        <div className="h-10 w-64 bg-ivory-200 dark:bg-charcoal-800 rounded-xl animate-pulse" />
        <div className="h-64 bg-ivory-200 dark:bg-charcoal-800 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 rounded-2xl bg-white dark:bg-charcoal-800 border border-gold/30 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-gold mx-auto" />
        <h2 className="font-serif text-2xl font-bold">Authentication Required</h2>
        <p className="text-sm text-charcoal/70 dark:text-ivory/70">Please sign in to access this PropertySphere portal.</p>
        <Link
          href="/auth/login"
          className="inline-block px-6 py-2.5 rounded-xl bg-forest text-ivory text-sm font-semibold"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  if (!allowedRoles.includes(user.role) && user.role !== 'ADMIN') {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 rounded-2xl bg-white dark:bg-charcoal-800 border border-red-500/30 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-red-500 mx-auto" />
        <h2 className="font-serif text-2xl font-bold">Role Access Restricted</h2>
        <p className="text-sm text-charcoal/70 dark:text-ivory/70">
          Your account role ({user.role}) does not have permission to view this portal.
        </p>
      </div>
    );
  }

  const unread = notifications.filter((n) => !n.isRead);
  const currentRole = pathname.split('/')[2];
  const currentSection = pathname.split('/')[3];
  const currentPortal = PORTAL_NAV.find(item => item.href === '/portal/' + currentRole);
  const modules = currentPortal && (user.role === 'ADMIN' || currentPortal.role === user.role || (user.role === 'PROSPECTIVE_TENANT' && currentRole === 'tenant') || (user.role === 'ACTIVE_TENANT' && currentRole === 'prospect')) ? MODULES[currentRole] ?? [] : [];
  const sectionTitle = modules.find(([slug]) => slug === currentSection)?.[1];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col lg:flex-row gap-6">
      <aside
        className={`${
          collapsed ? 'lg:w-16' : 'lg:w-60'
        } shrink-0 transition-all duration-200 rounded-2xl bg-forest text-ivory p-3.5 flex flex-col justify-between h-fit lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto`}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-2 pb-2 border-b border-gold/20">
            {!collapsed && <span className="text-xs font-semibold uppercase tracking-widest text-gold">Portals</span>}
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="p-1 rounded hover:bg-white/10"
              aria-label="Toggle sidebar"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>
          {PORTAL_NAV.filter((n) => n.href === '/portal/' + currentRole && (user.role === 'ADMIN' || n.role === user.role || modules.length > 0)).map((item) => {
            const Icon = LayoutDashboard;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                title="Overview"
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  active ? 'bg-gold text-charcoal' : 'text-ivory/85 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Overview</span>}
              </Link>
            );
          })}
          {modules.map(([slug, label]) => {
            const href = '/portal/' + currentRole + '/' + slug;
            const active = pathname === href;
            const Icon = slug === 'visits' ? Calendar : slug === 'rent' || slug === 'finance' ? Wallet : slug === 'properties' ? Building2 : slug === 'maintenance' || slug === 'work-orders' || slug === 'active' || slug === 'resolved' ? Wrench : slug === 'users' ? Users : slug === 'audit' ? ShieldAlert : slug === 'applications' || slug === 'inquiries' ? ClipboardList : FileText;
            return <Link key={href} href={href} title={label} aria-current={active ? 'page' : undefined} className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${active ? 'bg-gold text-charcoal' : 'text-ivory/85 hover:bg-white/10'}`}><Icon className="w-4 h-4 shrink-0" />{!collapsed && <span>{label}</span>}</Link>;
          })}
          {currentRole === 'prospect' && <Link href="/listings" title="Explore properties" className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-ivory/85 hover:bg-white/10"><Search className="w-4 h-4 shrink-0" />{!collapsed && <span>Explore Properties</span>}</Link>}
          {user.role === 'ADMIN' && !collapsed && <div className="pt-3 mt-3 border-t border-gold/20"><p className="px-3 text-[10px] uppercase tracking-wider text-gold mb-2">Role portals</p>{PORTAL_NAV.filter(item => item.href !== '/portal/' + currentRole).map(item => <Link key={item.href} href={item.href} className="block px-3 py-2 text-xs rounded-lg hover:bg-white/10">{item.label}</Link>)}</div>}
        </div>

        {!collapsed && (
          <div className="mt-6 pt-4 border-t border-gold/20 space-y-2">
            <div className="flex items-center justify-between text-xs text-gold-light px-1">
              <span className="flex items-center gap-1.5 font-semibold">
                <Bell className="w-3.5 h-3.5" /> Alerts
              </span>
              <span>{unread.length} unread</span>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {notifications.slice(0, 4).map((n) => (
                <div
                  key={n.id}
                  onClick={() => !n.isRead && markRead(n.id)}
                  className={`p-2 rounded-lg text-[11px] cursor-pointer ${
                    n.isRead ? 'bg-white/5 text-ivory/60' : 'bg-white/15 text-ivory border border-gold/30'
                  }`}
                >
                  <p className="font-semibold">{n.title}</p>
                  <p className="line-clamp-2 opacity-85">{n.message}</p>
                </div>
              ))}
              {notifications.length === 0 && <p className="text-[11px] text-ivory/50 px-1">No alerts yet.</p>}
            </div>
          </div>
        )}
      </aside>

      <div className="flex-1 min-w-0 space-y-6">
        <div className="pb-4 border-b border-gold/20">
          <h1 className="font-serif text-3xl font-bold text-forest dark:text-ivory">{sectionTitle ?? title}</h1>
          <p className="text-sm text-charcoal/70 dark:text-ivory/70 mt-1">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
