'use client';

import Link from 'next/link';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { usePathname } from 'next/navigation';

const navLinks = [
  { href: '/', label: 'Marketplace' },
  { href: '/mint', label: 'Mint' },
  { href: '/lend', label: 'Lend' },
  { href: '/rent', label: 'Rent' },
  { href: '/portfolio', label: 'Portfolio' },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <nav className="border-b border-gray-700 bg-gray-800/50 backdrop-blur-sm sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold">OS</span>
            </div>
            <span className="font-bold text-xl">OpenSea Clone</span>
          </Link>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center space-x-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  pathname === link.href
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Connect Wallet */}
          <ConnectButton />
        </div>
      </div>
    </nav>
  );
}
