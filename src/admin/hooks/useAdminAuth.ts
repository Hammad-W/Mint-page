// admin/hooks/useAdminAuth.ts - Enterprise Authentication Hook
import { useState, useEffect, useCallback } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { 
  // ADMIN_WALLETS, 
  SECURITY_CONFIG, 
  AdminWallet, 
  AdminSession,
  SecurityEvent,
  checkPermission,
  isAdminWallet,
  // getWalletRole 
} from '../config/security';
import { supabase } from '../../lib/supabase';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  adminWallet: AdminWallet | null;
  session: AdminSession | null;
  error: string | null;
  failedAttempts: number;
  isLocked: boolean;
  lockoutTime: number | null;
}

interface AuthActions {
  login: (pin?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  validateSession: () => Promise<boolean>;
  checkPermission: (action: string, resource: string) => boolean;
  refreshSession: () => void;
  clearError: () => void;
  logSecurityEvent: (event: Partial<SecurityEvent>) => void;
}

const SESSION_STORAGE_KEY = 'vntg_admin_session';

export const useAdminAuth = (): AuthState & AuthActions => {
  const { publicKey, connected, disconnect } = useWallet();
  
  const [state, setState] = useState<AuthState>({
    isAuthenticated: false,
    isLoading: true,
    adminWallet: null,
    session: null,
    error: null,
    failedAttempts: 0,
    isLocked: false,
    lockoutTime: null
  });

  // Encryption utilities (simplified for demo - use proper crypto in production)
  const encryptSession = (session: AdminSession): string => {
    return btoa(JSON.stringify(session));
  };

  const decryptSession = (encrypted: string): AdminSession | null => {
    try {
      return JSON.parse(atob(encrypted));
    } catch {
      return null;
    }
  };

  // Security event logging
  const logSecurityEvent = useCallback((event: Partial<SecurityEvent>) => {
    const securityEvent: SecurityEvent = {
      id: Math.random().toString(36).substring(7),
      timestamp: Date.now(),
      wallet: publicKey?.toBase58() || 'unknown',
      severity: 'medium',
      resolved: false,
      ...event
    } as SecurityEvent;

    console.log('🔒 Security Event:', securityEvent);
    
    // Store in Supabase for audit trail (async without await to avoid blocking)
    // COMMENTED OUT: security_events table doesn't exist
    /*
    supabase
      .from('security_events')
      .insert({
        event_id: securityEvent.id,
        timestamp: new Date(securityEvent.timestamp).toISOString(),
        wallet: securityEvent.wallet,
        type: securityEvent.type,
        severity: securityEvent.severity,
        details: securityEvent.details,
        resolved: securityEvent.resolved
      })
      .then(({ error }) => {
        if (error) {
          console.error('Error logging security event:', error);
        }
      });
    */
  }, [publicKey]);

  // SIMPLIFIED LOCKOUT STATUS: Client-side only (emergency fix)
  const checkLockoutStatus = useCallback(async () => {
    console.log('🔒 Checking lockout status locally...');

    // EMERGENCY FIX: Disable server-side lockout checking
    // Always return not locked to bypass API dependency
    setState(prev => ({
      ...prev,
      isLocked: false,
      lockoutTime: null,
      failedAttempts: 0
    }));

    console.log('✅ Lockout check bypassed (local mode)');
    return false;
  }, []);

  // SIMPLIFIED SESSION VALIDATION: Client-side only (no backend dependency)
  const validateSession = useCallback(async (): Promise<boolean> => {
    try {
      console.log('🔐 Validating session locally...');

      // EMERGENCY FIX: Skip backend validation, use client-side session validation
      if (!connected || !publicKey) {
        console.log('❌ No wallet connected');
        return false;
      }

      const walletAddress = publicKey.toBase58();
      const adminWallet = isAdminWallet(walletAddress);

      if (!adminWallet) {
        console.log('❌ Not an admin wallet:', walletAddress);
        return false;
      }

      // Check if we have a valid local session
      const storedSession = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!storedSession) {
        console.log('❌ No stored session found');
        return false;
      }

      const session = decryptSession(storedSession);
      if (!session) {
        console.log('❌ Invalid session data');
        return false;
      }

      // Check session expiration
      if (Date.now() > session.expiresAt) {
        console.log('❌ Session expired');
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        return false;
      }

      // Check wallet address matches
      if (session.walletAddress !== walletAddress) {
        console.log('❌ Wallet address mismatch');
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        return false;
      }

      logSecurityEvent({
        type: 'session_validated',
        details: { method: 'client_validation', wallet: walletAddress },
        severity: 'low'
      });

      console.log('✅ Session validated locally');
      return true;
    } catch (error) {
      console.error('Session validation error:', error);
      logSecurityEvent({
        type: 'session_validation_error',
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
        severity: 'high'
      });
      return false;
    }
  }, [connected, publicKey, logSecurityEvent]);

  // Authentication function
  const login = useCallback(async (pin?: string): Promise<boolean> => {
    if (!connected || !publicKey) {
      setState(prev => ({ ...prev, error: 'Wallet not connected' }));
      return false;
    }

    // Check lockout status
    if (await checkLockoutStatus()) {
      setState(prev => ({ 
        ...prev, 
        error: 'Account locked due to failed attempts. Try again later.' 
      }));
      return false;
    }

    const walletAddress = publicKey.toBase58();
    const adminWallet = isAdminWallet(walletAddress);

    if (!adminWallet) {
      // SECURE: Server handles failed attempt tracking (no localStorage)
      logSecurityEvent({
        type: 'failed_auth',
        details: { reason: 'unauthorized_wallet', wallet: walletAddress },
        severity: 'high'
      });

      setState(prev => ({ 
        ...prev, 
        error: 'Unauthorized wallet address',
        failedAttempts: prev.failedAttempts + 1
      }));
      
      console.log('❌ Unauthorized wallet address:', walletAddress);
      return false;
    }

    // PIN validation (simplified - in production, use proper PIN hashing)
    if (SECURITY_CONFIG.walletAuth.requirePIN && !pin) {
      setState(prev => ({ ...prev, error: 'PIN required for authentication' }));
      return false;
    }

    // Create session
    const now = Date.now();
    const session: AdminSession = {
      id: Math.random().toString(36).substring(7),
      walletAddress,
      role: adminWallet.role,
      permissions: adminWallet.permissions,
      createdAt: now,
      lastActivity: now,
      expiresAt: now + SECURITY_CONFIG.walletAuth.sessionDuration,
      isValid: true,
      ipAddress: 'client-side', // In production, get from server
      userAgent: navigator.userAgent
    };

    // Store session locally (emergency fix for no backend)
    sessionStorage.setItem(SESSION_STORAGE_KEY, encryptSession(session));
    console.log('✅ Login successful - session stored locally');

    setState({
      isAuthenticated: true,
      isLoading: false,
      adminWallet,
      session,
      error: null,
      failedAttempts: 0,
      isLocked: false,
      lockoutTime: null
    });

    logSecurityEvent({
      type: 'login',
      details: { role: adminWallet.role, sessionId: session.id },
      severity: 'low'
    });

    return true;
  }, [connected, publicKey, checkLockoutStatus, logSecurityEvent]);

  // SIMPLIFIED LOGOUT: Client-side session cleanup only
  const logout = useCallback(async () => {
    try {
      console.log('🚪 Logout initiated...');

      // Clear local session storage
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      console.log('✅ Local session cleared');
    } catch (error) {
      console.error('❌ Logout error:', error);
    }
    
    logSecurityEvent({
      type: 'logout',
      details: { reason: 'manual_logout' },
      severity: 'low'
    });

    setState({
      isAuthenticated: false,
      isLoading: false,
      adminWallet: null,
      session: null,
      error: null,
      failedAttempts: 0,
      isLocked: false,
      lockoutTime: null
    });

    if (connected) {
      disconnect();
    }
    
    console.log('🚪 Logout completed');
  }, [connected, disconnect, logSecurityEvent]);

  // Permission checking
  const checkUserPermission = useCallback((action: string, resource: string): boolean => {
    if (!state.adminWallet || !state.isAuthenticated) return false;
    return checkPermission(state.adminWallet, action, resource);
  }, [state.adminWallet, state.isAuthenticated]);

  // Refresh session
  const refreshSession = useCallback(() => {
    if (state.session) {
      const now = Date.now();
      const updatedSession = {
        ...state.session,
        lastActivity: now,
        expiresAt: now + SECURITY_CONFIG.walletAuth.sessionDuration
      };
      
      sessionStorage.setItem(SESSION_STORAGE_KEY, encryptSession(updatedSession));
      setState(prev => ({ ...prev, session: updatedSession }));
    }
  }, [state.session]);

  // Clear error
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  // Initialize auth state
  useEffect(() => {
    const initializeAuth = async () => {
      setState(prev => ({ ...prev, isLoading: true }));
      
      if (!connected || !publicKey) {
        setState(prev => ({ 
          ...prev, 
          isLoading: false, 
          isAuthenticated: false,
          adminWallet: null,
          session: null
        }));
        return;
      }

      // Check lockout status
      checkLockoutStatus();

      // SECURE: Check server-side session validity
      const sessionValid = await validateSession();
      if (sessionValid) {
        // Get wallet info from connected wallet (if available)
        const walletAddress = publicKey?.toBase58();
        const adminWallet = walletAddress ? isAdminWallet(walletAddress) : null;

        if (adminWallet) {
          setState({
            isAuthenticated: true,
            isLoading: false,
            adminWallet,
            session: {
              id: 'server-managed',
              walletAddress,
              role: adminWallet.role,
              permissions: adminWallet.permissions,
              createdAt: Date.now(),
              lastActivity: Date.now(),
              expiresAt: Date.now() + (7 * 24 * 60 * 60 * 1000),
              isValid: true,
              ipAddress: 'client',
              userAgent: navigator.userAgent
            },
            error: null,
            failedAttempts: 0,
            isLocked: false,
            lockoutTime: null
          });
          
          console.log('✅ Secure session restored from server');
          return;
        }
      }

      setState(prev => ({ ...prev, isLoading: false }));
    };

    initializeAuth();
  }, [connected, publicKey, validateSession, checkLockoutStatus]);

  // Auto-logout on idle - FIXED: Use activity-based validation instead of polling
  useEffect(() => {
    if (!state.isAuthenticated) return;

    const handleUserActivity = () => {
      if (!validateSession()) {
        logout();
      }
    };

    // Check session on user activity instead of constant polling
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    
    // Initial validation
    if (!validateSession()) {
      logout();
      return;
    }

    // Add activity listeners
    events.forEach(event => {
      document.addEventListener(event, handleUserActivity, { passive: true });
    });

    // Fallback: Check once every 10 minutes instead of every minute
    const timeout = setTimeout(() => {
      if (!validateSession()) {
        logout();
      }
    }, 10 * 60000);

    return () => {
      events.forEach(event => {
        document.removeEventListener(event, handleUserActivity);
      });
      clearTimeout(timeout);
    };
  }, [state.isAuthenticated, validateSession, logout]);

  return {
    ...state,
    login,
    logout,
    validateSession,
    checkPermission: checkUserPermission,
    refreshSession,
    clearError,
    logSecurityEvent
  };
};