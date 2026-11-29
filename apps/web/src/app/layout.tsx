import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import { Providers } from './providers';
import { Navbar } from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'PropertySphere | Luxury Property Listings, Rental Lifecycle & Facility Platform',
  description:
    'Architectural residences, end-to-end rental lifecycle automation, and institutional-grade portfolio analytics across India.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
          crossOrigin=""
        />
      </head>
      <body className="min-h-screen bg-ivory dark:bg-[#0F1412] text-charcoal dark:text-ivory antialiased">
        <Providers>
          <Navbar />
          <main className="min-h-[70vh]">{children}</main>
          <footer className="bg-forest text-ivory border-t border-gold/30 mt-12"><div className="max-w-7xl mx-auto px-6 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8"><div><p className="font-serif text-2xl font-bold">Property<span className="text-gold">Sphere</span></p><p className="text-sm mt-3 text-ivory/80">Discover homes and manage your rental journey in one place.</p></div><div className="space-y-3"><h2 className="text-gold font-semibold">Discover</h2><Link className="block text-sm hover:underline" href="/listings">All residences</Link><Link className="block text-sm hover:underline" href="/listings?city=Indore">Indore homes</Link><Link className="block text-sm hover:underline" href="/listings?city=Mumbai">Mumbai homes</Link></div><div className="space-y-3"><h2 className="text-gold font-semibold">Resources</h2><Link className="block text-sm hover:underline" href="/about">About us</Link><Link className="block text-sm hover:underline" href="/guides">Rental guides</Link><Link className="block text-sm hover:underline" href="/help">Help center</Link></div><div className="space-y-3"><h2 className="text-gold font-semibold">Your account</h2><Link className="block text-sm hover:underline" href="/auth/login">Sign in</Link><Link className="block text-sm hover:underline" href="/auth/register">Register</Link></div></div><div className="max-w-7xl mx-auto px-6 py-5 border-t border-gold/20 text-xs text-ivory/75">PropertySphere · Educational demonstration. Fictional inventory, representative images and sandbox payments only.</div></footer>
        </Providers>
      </body>
    </html>
  );
}
