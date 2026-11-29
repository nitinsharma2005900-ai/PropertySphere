'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Building2, LogOut, Moon, Sun, LayoutDashboard, Search, Menu, X } from 'lucide-react';
import { getPortalPathForRole, useAuth } from '@/lib/auth-context';

export function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [dark, setDark] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('ps_theme');
    const enabled = stored === 'dark' || (stored === null && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', enabled);
    setDark(enabled);
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('ps_theme', next ? 'dark' : 'light');
  };

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-40 glass-ivory border-b border-gold/25">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-lg bg-forest text-ivory flex items-center justify-center shadow-md group-hover:bg-emerald transition-colors">
            <Building2 className="w-5 h-5 text-gold" />
          </div>
          <div>
            <span className="font-serif text-xl font-bold tracking-tight text-forest dark:text-ivory">
              Property<span className="text-gold">Sphere</span>
            </span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-4 text-sm font-medium">
          <Link
            href="/listings"
            className={`flex items-center gap-1.5 transition-colors ${
              pathname.startsWith('/listings')
                ? 'text-forest dark:text-gold font-semibold'
                : 'text-charcoal/80 dark:text-ivory/80 hover:text-forest dark:hover:text-gold'
            }`}
          >
            <Search className="w-4 h-4" />
            Explore Residences
          </Link>
          {!user && <><Link href="/about" className="hover:underline">About</Link><Link href="/guides" className="hover:underline">Rental Guides</Link><Link href="/help" className="hover:underline">Help</Link></>}
          {user && (
            <Link
              href={getPortalPathForRole(user.role)}
              className={`flex items-center gap-1.5 transition-colors ${
                pathname.startsWith('/portal')
                  ? 'text-forest dark:text-gold font-semibold'
                  : 'text-charcoal/80 dark:text-ivory/80 hover:text-forest dark:hover:text-gold'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              My Portal
            </Link>
          )}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          <button
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            aria-pressed={dark}
            className="p-2 rounded-lg border border-gold/30 hover:bg-forest/10 dark:hover:bg-ivory/10 transition-colors"
          >
            {dark ? <Sun className="w-4 h-4 text-gold" /> : <Moon className="w-4 h-4 text-forest" />}
          </button>

          {user ? (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-xs font-semibold text-forest dark:text-ivory">{user.fullName}</p>
                <p className="text-[11px] uppercase tracking-wider text-gold-dark dark:text-gold">
                  {user.role.replace('_', ' ')}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-charcoal text-ivory text-xs font-medium hover:bg-forest transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/auth/login"
                className="px-4 py-2 rounded-lg text-sm font-medium text-forest dark:text-ivory hover:bg-forest/10 transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/auth/register"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-forest text-ivory hover:bg-emerald transition-colors shadow-sm"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>

        <button
          className="lg:hidden p-2 rounded-lg border border-gold/30"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden px-4 pb-4 pt-2 space-y-2 border-t border-gold/20 bg-ivory dark:bg-charcoal">
          <button type="button" onClick={toggleTheme} aria-label="Toggle color theme" aria-pressed={dark} className="flex items-center gap-2 py-2 text-sm font-medium">{dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}{dark ? "Light mode" : "Dark mode"}</button>
          <Link href="/listings" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium">
            Explore Residences
          </Link>
          {!user && <><Link href="/about" onClick={()=>setMobileOpen(false)} className="block py-2 text-sm">About</Link><Link href="/guides" onClick={()=>setMobileOpen(false)} className="block py-2 text-sm">Rental Guides</Link><Link href="/help" onClick={()=>setMobileOpen(false)} className="block py-2 text-sm">Help</Link></>}
          {user ? (
            <>
              <Link
                href={getPortalPathForRole(user.role)}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm font-medium text-forest dark:text-gold"
              >
                My Portal ({user.role.replace('_', ' ')})
              </Link>
              <button onClick={handleLogout} className="w-full text-left py-2 text-sm text-red-600">
                Sign Out
              </button>
            </>
          ) : (
            <div className="flex gap-2 pt-2">
              <Link href="/auth/login" className="flex-1 text-center py-2 rounded-lg border border-forest text-sm">
                Sign In
              </Link>
              <Link href="/auth/register" className="flex-1 text-center py-2 rounded-lg bg-forest text-ivory text-sm">
                Register
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
