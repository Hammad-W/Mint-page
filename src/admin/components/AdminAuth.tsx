// admin/components/AdminAuth.tsx - Admin Authentication Component
import React, { useState, useEffect, useCallback } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { getWalletRole } from '../config/security';
import { useAutoCleanupMessage } from '../../utils/hooks';

interface AdminAuthProps {
  children: React.ReactNode;
}

export const AdminAuth: React.FC<AdminAuthProps> = ({ children }) => {
  const { connected, publicKey, disconnect } = useWallet();
  const { 
    isAuthenticated, 
    isLoading, 
    adminWallet, 
    error, 
    failedAttempts, 
    isLocked, 
    lockoutTime,
    login, 
    logout, 
    clearError 
  } = useAdminAuth();

  const [pin, setPin] = useState('');
  const [showPinInput, setShowPinInput] = useState(false);
  const [isAttemptingLogin, setIsAttemptingLogin] = useState(false);

  // Handle wallet connection change
  useEffect(() => {
    if (connected && publicKey && !isAuthenticated) {
      const walletAddress = publicKey.toBase58();
      const role = getWalletRole(walletAddress);
      
      if (role) {
        setShowPinInput(true);
      } else {
        // Invalid admin wallet
        setTimeout(() => {
          disconnect();
        }, 2000);
      }
    } else if (!connected) {
      setShowPinInput(false);
      setPin('');
    }
  }, [connected, publicKey, isAuthenticated, disconnect]);

  // Handle PIN submission
  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isLocked) return;
    
    setIsAttemptingLogin(true);
    clearError();

    try {
      const success = await login(pin);
      if (success) {
        setPin('');
        setShowPinInput(false);
      }
    } catch (error) {
      console.error('Login error:', error);
    } finally {
      setIsAttemptingLogin(false);
    }
  };

  // Handle logout
  const handleLogout = () => {
    logout();
    setPin('');
    setShowPinInput(false);
  };

  // Calculate lockout remaining time
  const getLockoutRemainingTime = useCallback((): number => {
    if (!isLocked || !lockoutTime) return 0;
    const remaining = Math.max(0, lockoutTime - Date.now());
    return Math.ceil(remaining / 1000);
  }, [isLocked, lockoutTime]);

  const [lockoutRemaining, setLockoutRemaining] = useState(getLockoutRemainingTime());

  // Use auto cleanup hook for error messages
  useAutoCleanupMessage(null, error, () => {}, clearError, 5000);

  // Update lockout countdown
  useEffect(() => {
    if (isLocked && lockoutTime) {
      const interval = setInterval(() => {
        const remaining = getLockoutRemainingTime();
        setLockoutRemaining(remaining);
        
        if (remaining <= 0) {
          clearInterval(interval);
          window.location.reload();
        }
      }, 1000);

      return () => clearInterval(interval);
    }
    return undefined;
  }, [isLocked, lockoutTime, getLockoutRemainingTime]);

  // Format remaining lockout time
  const formatLockoutTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="bg-gray-800 rounded-lg p-8 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-white text-lg">Initializing Admin Panel...</p>
        </div>
      </div>
    );
  }

  // Already authenticated - show admin panel
  if (isAuthenticated && adminWallet) {
    return (
      <div className="min-h-screen bg-gray-900">
        {/* Admin Header */}
        <div className="bg-gray-800 border-b border-gray-700 px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-4">
              <div className="bg-purple-600 rounded-full w-10 h-10 flex items-center justify-center">
                <span className="text-white font-bold text-sm">
                  {adminWallet.role.charAt(0).toUpperCase()}
                </span>
              </div>
              <div>
                <h2 className="text-white font-semibold">VNTG Admin Panel</h2>
                <p className="text-gray-400 text-sm">
                  {adminWallet.role.charAt(0).toUpperCase() + adminWallet.role.slice(1)} Admin • 
                  {publicKey?.toBase58().slice(0, 8)}...{publicKey?.toBase58().slice(-4)}
                </p>
              </div>
            </div>
            
            <button
              onClick={handleLogout}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Admin Content */}
        <div className="flex-1">
          {children}
        </div>
      </div>
    );
  }

  // Authentication required
  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center">
      <div className="max-w-md w-full mx-4">
        <div className="bg-gray-800 rounded-lg p-8 shadow-xl">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="bg-purple-600 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">VNTG Admin Access</h1>
            <p className="text-gray-400">Secure access to NFT platform management</p>
          </div>

          {/* Account Locked */}
          {isLocked && (
            <div className="bg-red-900 border border-red-700 rounded-lg p-4 mb-6">
              <div className="flex items-center mb-2">
                <svg className="w-5 h-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
                <h3 className="text-red-300 font-semibold">Account Locked</h3>
              </div>
              <p className="text-red-200 text-sm mb-2">
                Too many failed login attempts. Please wait before trying again.
              </p>
              <p className="text-red-300 font-mono text-lg">
                {formatLockoutTime(lockoutRemaining)}
              </p>
            </div>
          )}

          {/* Wallet Connection */}
          {!connected && (
            <div className="space-y-4">
              <div className="text-center">
                <p className="text-gray-300 mb-4">Connect your admin wallet to continue</p>
                <WalletMultiButton className="!bg-purple-600 hover:!bg-purple-700 !rounded-lg !font-medium" />
              </div>
              
              <div className="bg-blue-900 border border-blue-700 rounded-lg p-4">
                <h3 className="text-blue-300 font-medium mb-2">Authorized Admin Wallets</h3>
                <ul className="text-blue-200 text-sm space-y-1">
                  <li>• Primary Admin: 8KPp3D...CUxL</li>
                  <li>• Backup Admin: BssdgQ...oXAR</li>
                  <li>• Testing Admin: BJ8otV...bBAv</li>
                  <li>• Emergency Admin: FHX9Lk...j25p1z</li>
                </ul>
              </div>
            </div>
          )}

          {/* PIN Input */}
          {connected && showPinInput && !isLocked && (
            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div className="text-center mb-4">
                <p className="text-green-300 mb-2">✅ Authorized wallet connected</p>
                <p className="text-gray-300 text-sm">
                  Role: <span className="font-semibold capitalize">
                    {getWalletRole(publicKey?.toBase58() || '')}
                  </span>
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Enter Admin PIN
                </label>
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Enter your PIN"
                  maxLength={6}
                  disabled={isAttemptingLogin}
                />
              </div>

              <button
                type="submit"
                disabled={!pin || pin.length < 4 || isAttemptingLogin}
                className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-6 rounded-lg transition-colors"
              >
                {isAttemptingLogin ? (
                  <span className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Authenticating...
                  </span>
                ) : (
                  'Access Admin Panel'
                )}
              </button>

              {failedAttempts > 0 && (
                <p className="text-yellow-300 text-sm text-center">
                  ⚠️ Failed attempts: {failedAttempts}/3
                </p>
              )}
            </form>
          )}

          {/* Invalid Wallet */}
          {connected && !showPinInput && !isLocked && (
            <div className="bg-red-900 border border-red-700 rounded-lg p-4">
              <div className="flex items-center mb-2">
                <svg className="w-5 h-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 className="text-red-300 font-semibold">Unauthorized Wallet</h3>
              </div>
              <p className="text-red-200 text-sm">
                This wallet is not authorized for admin access. Disconnecting...
              </p>
            </div>
          )}

          {/* Error Display */}
          {error && (
            <div className="bg-red-900 border border-red-700 rounded-lg p-4 mt-4">
              <p className="text-red-300 text-sm">{error}</p>
            </div>
          )}

          {/* Security Features */}
          <div className="mt-8 pt-6 border-t border-gray-700">
            <h3 className="text-gray-300 font-medium mb-3">Security Features</h3>
            <ul className="text-gray-400 text-sm space-y-1">
              <li>🔒 Multi-wallet authentication</li>
              <li>🔑 PIN-based secondary authentication</li>
              <li>⏱️ 24-hour secure sessions</li>
              <li>🚫 Automatic lockout protection</li>
              <li>📝 Complete audit logging</li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-8">
          <p className="text-gray-500 text-sm">
            VNTG NFT Platform • Enterprise Admin Portal
          </p>
        </div>
      </div>
    </div>
  );
};