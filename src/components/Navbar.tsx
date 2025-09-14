// frontend/src/components/Navbar.tsx
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { useApp } from '../contexts/AppProvider';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const { connected, publicKey } = useWallet();
  const { state } = useApp();

  const navigation = [
    { name: 'Mint', href: '/' },
    { name: 'Profile', href: '/profile' },
    { name: 'Admin', href: '/admin' },
  ];

  const isActiveRoute = (href: string) => {
    return location.pathname === href;
  };

  const truncateAddress = (address: string) => {
    return `${address.slice(0, 4)}...${address.slice(-4)}`;
  };

  return (
    <nav className="bg-black/20 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo and Brand */}
          <div className="flex items-center">
            <Link to="/" className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">N</span>
              </div>
              <span className="text-white font-bold text-xl">
                {state.nftMetadata.name}
              </span>
            </Link>
          </div>

          {/* Navigation Links */}
          <div className="hidden md:block">
            <div className="ml-10 flex items-baseline space-x-4">
              {navigation.map((item) => (
                <Link
                  key={item.name}
                  to={item.href}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActiveRoute(item.href)
                      ? 'bg-white/20 text-white'
                      : 'text-gray-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {item.name}
                </Link>
              ))}
            </div>
          </div>

          {/* Right side - Wallet Connection and Stats */}
          <div className="flex items-center space-x-4">
            {/* Supply Counter */}
            <div className="hidden sm:flex items-center space-x-2 text-sm text-gray-300">
              <span className="text-white font-semibold">
                {state.nftMetadata.mintedSupply}/{state.nftMetadata.totalSupply}
              </span>
              <span>minted</span>
            </div>

            {/* Mint Status Indicator */}
            {state.isPaused && (
              <div className="flex items-center space-x-1">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                <span className="text-red-400 text-sm font-medium">Paused</span>
              </div>
            )}

            {state.currentTier && !state.isPaused && (
              <div className="flex items-center space-x-1">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-green-400 text-sm font-medium">
                  {state.currentTier.name} Live
                </span>
              </div>
            )}

            {/* Wallet Connection */}
            <div className="flex items-center space-x-2">
              {connected && publicKey && (
                <div className="hidden sm:flex items-center space-x-2 text-sm text-gray-300">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>{truncateAddress(publicKey.toBase58())}</span>
                </div>
              )}
              
              <WalletMultiButton className="!bg-gradient-to-r !from-purple-600 !to-pink-600 hover:!from-purple-700 hover:!to-pink-700 !rounded-lg !font-medium !text-sm !px-4 !py-2 !transition-all !duration-200" />
            </div>
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden">
            <button
              type="button"
              className="inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-white hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
              aria-controls="mobile-menu"
              aria-expanded="false"
            >
              <span className="sr-only">Open main menu</span>
              <svg
                className="block h-6 w-6"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <div className="md:hidden" id="mobile-menu">
        <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3 border-t border-white/10">
          {navigation.map((item) => (
            <Link
              key={item.name}
              to={item.href}
              className={`block px-3 py-2 rounded-md text-base font-medium transition-colors ${
                isActiveRoute(item.href)
                  ? 'bg-white/20 text-white'
                  : 'text-gray-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.name}
            </Link>
          ))}
          
          {/* Mobile supply counter */}
          <div className="px-3 py-2 text-sm text-gray-300">
            <span className="text-white font-semibold">
              {state.nftMetadata.mintedSupply}/{state.nftMetadata.totalSupply}
            </span>{' '}
            minted
          </div>
        </div>
      </div>
    </nav>
  );
};