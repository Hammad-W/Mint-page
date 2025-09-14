// admin/config/security.ts - Enterprise Security Configuration
// import { PublicKey } from '@solana/web3.js';

export interface AdminWallet {
  address: string;
  role: 'primary' | 'backup' | 'emergency';
  permissions: AdminPermission[];
  isActive: boolean;
}

export interface AdminPermission {
  action: string;
  resource: string;
  conditions?: string[];
}

export interface SecurityConfig {
  walletAuth: {
    adminWallets: AdminWallet[];
    requirePIN: boolean;
    sessionDuration: number;
    maxFailedAttempts: number;
  };
  sessionSecurity: {
    encryptionKey: string;
    autoLogout: boolean;
    idleTimeout: number;
    sessionValidation: boolean;
  };
  accessControl: {
    auditLogging: boolean;
    ipWhitelist: string[];
    mfaEnabled: boolean;
    emergencyLockdown: boolean;
  };
}

// Production Admin Wallets Configuration
export const ADMIN_WALLETS: AdminWallet[] = [
  {
    address: "CN3ZMVy2jDBTX1LNnVxEuZAtxDXKL9LHgZk3QXRMQXqX", // User's primary admin wallet
    role: 'primary',
    permissions: [
      { action: 'manage', resource: 'treasury' },
      { action: 'view', resource: 'treasury' },
      { action: 'manage', resource: 'collections' },
      { action: 'view', resource: 'collections' },
      { action: 'manage', resource: 'whitelist' },
      { action: 'view', resource: 'whitelist' },
      { action: 'manage', resource: 'analytics' },
      { action: 'view', resource: 'analytics' },
      { action: 'execute', resource: 'emergency' },
      { action: 'manage', resource: 'emergency' },
      { action: 'view', resource: 'emergency' },
      { action: 'manage', resource: 'users' },
      { action: 'view', resource: 'users' },
      { action: 'configure', resource: 'phases' },
      { action: 'manage', resource: 'phases' },
      { action: 'view', resource: 'phases' },
      { action: 'manage', resource: 'pricing' },
      { action: 'view', resource: 'pricing' },
      { action: 'update', resource: 'pricing' },
      { action: 'manage', resource: 'security' },
      { action: 'view', resource: 'security' },
      { action: 'manage', resource: 'monitoring' },
      { action: 'view', resource: 'monitoring' },
      { action: 'manage', resource: 'dashboard' },
      { action: 'view', resource: 'dashboard' },
      { action: 'create', resource: 'all' },
      { action: 'read', resource: 'all' },
      { action: 'update', resource: 'all' },
      { action: 'delete', resource: 'all' },
      { action: 'admin', resource: 'all' }
    ],
    isActive: true
  },
  {
    address: "BJ8otVq3HZvYbMhMsSZUt5xmL5R8MTiG9sTLNGRnbBAv", // Client testing wallet
    role: 'primary',
    permissions: [
      { action: 'manage', resource: 'treasury' },
      { action: 'view', resource: 'treasury' },
      { action: 'manage', resource: 'collections' },
      { action: 'view', resource: 'collections' },
      { action: 'manage', resource: 'whitelist' },
      { action: 'view', resource: 'whitelist' },
      { action: 'manage', resource: 'analytics' },
      { action: 'view', resource: 'analytics' },
      { action: 'execute', resource: 'emergency' },
      { action: 'manage', resource: 'emergency' },
      { action: 'view', resource: 'emergency' },
      { action: 'manage', resource: 'users' },
      { action: 'view', resource: 'users' },
      { action: 'configure', resource: 'phases' },
      { action: 'manage', resource: 'phases' },
      { action: 'view', resource: 'phases' },
      { action: 'manage', resource: 'pricing' },
      { action: 'view', resource: 'pricing' },
      { action: 'update', resource: 'pricing' },
      { action: 'manage', resource: 'security' },
      { action: 'view', resource: 'security' },
      { action: 'manage', resource: 'monitoring' },
      { action: 'view', resource: 'monitoring' },
      { action: 'manage', resource: 'dashboard' },
      { action: 'view', resource: 'dashboard' },
      { action: 'create', resource: 'all' },
      { action: 'read', resource: 'all' },
      { action: 'update', resource: 'all' },
      { action: 'delete', resource: 'all' },
      { action: 'admin', resource: 'all' }
    ],
    isActive: true
  },
  {
    address: "8KPp3DCjvYRCTCQhFWVK1FEjbXvr16hSKdXQpB8TXsi4", // Client primary (future)
    role: 'primary',
    permissions: [
      { action: 'manage', resource: 'treasury' },
      { action: 'manage', resource: 'collections' },
      { action: 'manage', resource: 'whitelist' },
      { action: 'view', resource: 'analytics' },
      { action: 'execute', resource: 'emergency' },
      { action: 'manage', resource: 'users' },
      { action: 'configure', resource: 'phases' },
      { action: 'manage', resource: 'pricing' }
    ],
    isActive: false // Disabled for now, enable for production
  },
  {
    address: "BssdgQR7kqaDzxhnuKMyKv6euApJDg53S8z97iqYktmS", // Client backup (future)
    role: 'backup',
    permissions: [
      { action: 'view', resource: 'treasury' },
      { action: 'manage', resource: 'collections' },
      { action: 'manage', resource: 'whitelist' },
      { action: 'view', resource: 'analytics' },
      { action: 'execute', resource: 'emergency' },
      { action: 'view', resource: 'pricing' }
    ],
    isActive: false // Disabled for now, enable for production
  },
  {
    address: "FHX9LkdiVAvtewsWozXpXGANToVFo7ya7YG6E43kCUxL", // Emergency wallet with full admin access
    role: 'primary',
    permissions: [
      { action: 'manage', resource: 'treasury' },
      { action: 'view', resource: 'treasury' },
      { action: 'manage', resource: 'collections' },
      { action: 'view', resource: 'collections' },
      { action: 'manage', resource: 'whitelist' },
      { action: 'view', resource: 'whitelist' },
      { action: 'manage', resource: 'analytics' },
      { action: 'view', resource: 'analytics' },
      { action: 'execute', resource: 'emergency' },
      { action: 'manage', resource: 'emergency' },
      { action: 'view', resource: 'emergency' },
      { action: 'manage', resource: 'users' },
      { action: 'view', resource: 'users' },
      { action: 'configure', resource: 'phases' },
      { action: 'manage', resource: 'phases' },
      { action: 'view', resource: 'phases' },
      { action: 'manage', resource: 'pricing' },
      { action: 'view', resource: 'pricing' },
      { action: 'update', resource: 'pricing' },
      { action: 'manage', resource: 'security' },
      { action: 'view', resource: 'security' },
      { action: 'manage', resource: 'monitoring' },
      { action: 'view', resource: 'monitoring' },
      { action: 'manage', resource: 'dashboard' },
      { action: 'view', resource: 'dashboard' },
      { action: 'create', resource: 'all' },
      { action: 'read', resource: 'all' },
      { action: 'update', resource: 'all' },
      { action: 'delete', resource: 'all' },
      { action: 'admin', resource: 'all' }
    ],
    isActive: true
  }
];

// Security Configuration
export const SECURITY_CONFIG: SecurityConfig = {
  walletAuth: {
    adminWallets: ADMIN_WALLETS,
    requirePIN: false, // EMERGENCY FIX: Disabled PIN requirement
    sessionDuration: 24 * 60 * 60 * 1000, // 24 hours
    maxFailedAttempts: 3
  },
  sessionSecurity: {
    encryptionKey: process.env.REACT_APP_ADMIN_ENCRYPTION_KEY || 'vntg-admin-key-2024',
    autoLogout: true,
    idleTimeout: 2 * 60 * 60 * 1000, // 2 hours
    sessionValidation: true
  },
  accessControl: {
    auditLogging: true,
    ipWhitelist: [], // Empty = no IP restrictions (can be configured)
    mfaEnabled: false, // Ready for future MFA implementation
    emergencyLockdown: false
  }
};

// Permission Checking Utilities
export const checkPermission = (
  wallet: AdminWallet,
  action: string,
  resource: string
): boolean => {
  if (!wallet.isActive) return false;
  
  return wallet.permissions.some(permission => 
    permission.action === action && permission.resource === resource
  ) || wallet.permissions.some(permission =>
    permission.action === 'manage' && permission.resource === resource
  );
};

export const isAdminWallet = (address: string): AdminWallet | null => {
  return ADMIN_WALLETS.find(wallet => 
    wallet.address === address && wallet.isActive
  ) || null;
};

export const getWalletRole = (address: string): string | null => {
  const wallet = isAdminWallet(address);
  return wallet ? wallet.role : null;
};

// Security Event Types
export interface SecurityEvent {
  id: string;
  timestamp: number;
  type: 'login' | 'logout' | 'failed_auth' | 'permission_denied' | 'emergency' | 'emergency_action' | 'treasury_action' | 'admin_action' | 'session_validated' | 'session_invalid' | 'session_validation_error';
  wallet: string;
  details: any;
  severity: 'low' | 'medium' | 'high' | 'critical';
  resolved: boolean;
}

// Session Management
export interface AdminSession {
  id: string;
  walletAddress: string;
  role: string;
  permissions: AdminPermission[];
  createdAt: number;
  lastActivity: number;
  expiresAt: number;
  isValid: boolean;
  ipAddress?: string;
  userAgent?: string;
}

// Emergency Protocols
export const EMERGENCY_ACTIONS = {
  PLATFORM_HALT: 'platform_halt',
  WALLET_LOCKDOWN: 'wallet_lockdown',
  TREASURY_FREEZE: 'treasury_freeze',
  COLLECTION_PAUSE: 'collection_pause',
  ADMIN_REVOKE: 'admin_revoke'
} as const;

export type EmergencyAction = typeof EMERGENCY_ACTIONS[keyof typeof EMERGENCY_ACTIONS];

// Treasury Security Thresholds
export const TREASURY_SECURITY = {
  LARGE_WITHDRAWAL_THRESHOLD: 10, // 10 SOL requires additional confirmation
  DAILY_WITHDRAWAL_LIMIT: 100, // 100 SOL per day per admin
  MULTI_SIG_THRESHOLD: 50, // 50 SOL requires multiple signatures
  EMERGENCY_FREEZE_THRESHOLD: 1000 // Auto-freeze if 1000+ SOL attempted
};

// Rate Limiting Configuration
export const RATE_LIMITS = {
  LOGIN_ATTEMPTS: { max: 5, window: 15 * 60 * 1000 }, // 5 attempts per 15 minutes
  API_CALLS: { max: 1000, window: 60 * 60 * 1000 }, // 1000 calls per hour
  TREASURY_ACTIONS: { max: 10, window: 60 * 60 * 1000 }, // 10 treasury actions per hour
  EMERGENCY_ACTIONS: { max: 3, window: 60 * 60 * 1000 } // 3 emergency actions per hour
};