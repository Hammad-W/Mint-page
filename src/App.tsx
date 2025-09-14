// src/App.tsx
import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import {
  useWallet
} from '@solana/wallet-adapter-react';
import {
  WalletMultiButton,
  WalletDisconnectButton
} from '@solana/wallet-adapter-react-ui';

// Import pages
import { CollectionsPage } from './pages/CollectionsPage';
import { CollectionMintPage } from './pages/CollectionMintPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';

// Import ErrorBoundary
import ErrorBoundary from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';

// DEPLOYMENT FIX: Removed centralized phase manager - using unified system
// Import custom wallet provider
import { WalletProvider } from './contexts/WalletProvider';
import { AppProvider } from './contexts/AppProvider';
import { ThemeProvider } from './contexts/ThemeContext';
import { useSupplySyncService } from './hooks/useSupplySyncService';

import './App.css';

// Import wallet adapter CSS
require('@solana/wallet-adapter-react-ui/styles.css');

// Navigation Component with Wallet Controls
const Navigation: React.FC = () => {
  const { connected, publicKey } = useWallet();

  return (
    <nav className="bg-gray-900 text-white p-4">
      <div className="max-w-7xl mx-auto flex justify-between items-center">
        {/* Logo/Brand */}
        <Link to="/" className="text-2xl font-bold">
          VNTG RELIC BOXES
        </Link>

        {/* Navigation Links */}
        <div className="flex items-center space-x-6">
          <Link to="/" className="hover:text-purple-400 transition-colors">
            Collections
          </Link>
          
          {connected && (
            <Link to="/profile" className="hover:text-purple-400 transition-colors">
              My NFTs
            </Link>
          )}

          {/* Wallet Controls */}
          <div className="flex items-center space-x-2">
            {!connected ? (
              <WalletMultiButton className="!bg-purple-600 hover:!bg-purple-700 !rounded-lg !px-4 !py-2" />
            ) : (
              <div className="flex items-center space-x-3">
                <div className="text-sm text-gray-300 bg-gray-800 px-3 py-1 rounded-lg">
                  {publicKey?.toBase58().slice(0, 4)}...{publicKey?.toBase58().slice(-4)}
                </div>
                <div className="disconnect-wrapper">
                  <WalletDisconnectButton className="!bg-purple-600 !text-white !border-purple-600 !rounded-lg !px-3 !py-1 !text-sm !font-medium" />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

// Protected Admin Route Component
const ProtectedAdminRoute: React.FC = () => {
  // The AdminPage now handles its own authentication
  return <AdminPage />;
};

function App() {
  // Initialize supply sync service
  useSupplySyncService();
  
  // DEPLOYMENT FIX: Initialization moved to UnifiedPhaseService
  useEffect(() => {
    console.log('✅ App startup: Using unified phase system with supply counter');
  }, []);

  return (
    <WalletProvider>
      <AppProvider>
        <ThemeProvider>
          <Router>
          <div className="min-h-screen" style={{ backgroundColor: '#1a1a1a' }}>
            <Navigation />
            <main>
              <ErrorBoundary>
                <Routes>
                  <Route path="/" element={<CollectionsPage />} />
                  <Route path="/mint/:collectionId" element={<CollectionMintPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/admin" element={<ProtectedAdminRoute />} />
                </Routes>
              </ErrorBoundary>
            </main>
            <ToastContainer />
          </div>
          </Router>
        </ThemeProvider>
      </AppProvider>
    </WalletProvider>
  );
}

export default App;