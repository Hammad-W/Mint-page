import React from 'react';
import { AdminPanel } from '../admin/components/AdminPanel';
import { useAdminAuth } from '../admin/hooks/useAdminAuth';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';

// Main Admin Page Component with Integrated Authentication
export const AdminPage: React.FC = () => {
  const { connected, publicKey } = useWallet();
  const { isAuthenticated, isLoading, adminWallet, error, login, logout, clearError } = useAdminAuth();

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="bg-gray-800 rounded-lg p-8 max-w-md w-full mx-4">
          <div className="text-center">
            <div className="animate-spin w-8 h-8 border-3 border-purple-500 border-t-transparent rounded-full mx-auto mb-4"></div>
            <h2 className="text-white text-lg font-semibold mb-2">Initializing Admin Auth...</h2>
            <p className="text-gray-400 text-sm">Verifying admin access</p>
          </div>
        </div>
      </div>
    );
  }

  // Show wallet connection if not connected
  if (!connected || !publicKey) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="bg-gray-800 rounded-lg p-8 max-w-md w-full mx-4">
          <div className="text-center">
            <h2 className="text-white text-xl font-semibold mb-4">🔐 Admin Access Required</h2>
            <p className="text-gray-400 mb-6">Connect your admin wallet to access the dashboard</p>
            <WalletMultiButton className="!bg-purple-600 hover:!bg-purple-700 !rounded-lg !px-6 !py-3" />
          </div>
        </div>
      </div>
    );
  }

  // Show login form if wallet connected but not authenticated
  if (connected && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="bg-gray-800 rounded-lg p-8 max-w-md w-full mx-4">
          <div className="text-center">
            <h2 className="text-white text-xl font-semibold mb-4">🔐 Admin Login</h2>
            <p className="text-gray-400 mb-4">
              Wallet: {publicKey?.toBase58().slice(0, 8)}...{publicKey?.toBase58().slice(-8)}
            </p>

            {error && (
              <div className="bg-red-900 border border-red-700 rounded-lg p-3 mb-4">
                <p className="text-red-300 text-sm">{error}</p>
                <button
                  onClick={clearError}
                  className="text-red-400 hover:text-red-300 text-xs mt-1"
                >
                  Dismiss
                </button>
              </div>
            )}

            <button
              onClick={() => login()}
              className="w-full bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors"
            >
              🚀 Login as Admin
            </button>

            <p className="text-gray-500 text-xs mt-4">
              Only authorized admin wallets can access this panel
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated admin view
  return (
    <div>
      <div className="bg-gray-800 border-b border-gray-700 px-6 py-3">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-white font-semibold">🔐 Authenticated Admin Panel</h1>
            <p className="text-gray-400 text-xs">
              {adminWallet?.role.toUpperCase()} • {publicKey?.toBase58().slice(0, 8)}...{publicKey?.toBase58().slice(-8)}
            </p>
          </div>
          <button
            onClick={logout}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm transition-colors"
          >
            🚪 Logout
          </button>
        </div>
      </div>
      <AdminPanel />
    </div>
  );
};