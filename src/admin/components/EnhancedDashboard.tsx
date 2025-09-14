// admin/components/EnhancedDashboard.tsx - Enterprise Admin Dashboard with Real-time Metrics
import React, { useState, useEffect } from 'react';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { COLLECTIONS } from '../../data/collections';
import { systemHealthMonitor, SystemHealthDetails, PerformanceMetrics } from '../../utils/systemHealthMonitor';
import { QuickMintingControls } from '../../components/QuickMintingControls';
import { useAutoCleanupMessage, useAsyncEffect } from '../../utils/hooks';

interface DashboardMetrics {
  // Financial metrics
  totalRevenue: number;
  todayRevenue: number;
  avgRevenuePerDay: number;
  revenueGrowth: number; // percentage change
  projectedMonthlyRevenue: number;
  
  // Collection metrics
  totalNFTsMinted: number;
  todayMints: number;
  avgMintsPerDay: number;
  mintingVelocity: number; // mints per hour
  collectionProgress: {
    [key: string]: {
      minted: number;
      total: number;
      percentage: number;
      revenue: number;
    };
  };
  
  // User metrics
  totalUsers: number;
  activeUsers: number;
  newUsersToday: number;
  userGrowthRate: number;
  topSpenders: Array<{
    address: string;
    totalSpent: number;
    mintCount: number;
  }>;
  
  // Platform health
  systemStatus: 'operational' | 'degraded' | 'maintenance' | 'incident';
  uptime: number; // percentage
  avgResponseTime: number; // milliseconds
  errorRate: number; // percentage
  activeConnections: number;
  
  // Market metrics
  floorPrices: { [key: string]: number };
  tradingVolume: number;
  marketCapitalization: number;
  holderDistribution: {
    whales: number; // >10 NFTs
    dolphins: number; // 3-10 NFTs
    fish: number; // 1-2 NFTs
  };
  
  // Security metrics
  securityEvents: number;
  failedAttempts: number;
  suspiciousActivity: number;
  emergencyActions: number;
}

interface AlertItem {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message: string;
  timestamp: Date;
  actionRequired: boolean;
  acknowledged: boolean;
}

// SystemHealth interface is now imported from systemHealthMonitor

export const EnhancedDashboard: React.FC = () => {
  const { adminWallet, checkPermission, logSecurityEvent } = useAdminAuth();
  
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalRevenue: 0,
    todayRevenue: 0,
    avgRevenuePerDay: 0,
    revenueGrowth: 0,
    projectedMonthlyRevenue: 0,
    totalNFTsMinted: 0,
    todayMints: 0,
    avgMintsPerDay: 0,
    mintingVelocity: 0,
    collectionProgress: {},
    totalUsers: 0,
    activeUsers: 0,
    newUsersToday: 0,
    userGrowthRate: 0,
    topSpenders: [],
    systemStatus: 'operational',
    uptime: 99.9,
    avgResponseTime: 120,
    errorRate: 0.1,
    activeConnections: 0,
    floorPrices: {},
    tradingVolume: 0,
    marketCapitalization: 0,
    holderDistribution: { whales: 0, dolphins: 0, fish: 0 },
    securityEvents: 0,
    failedAttempts: 0,
    suspiciousActivity: 0,
    emergencyActions: 0
  });
  
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [systemHealthDetails, setSystemHealthDetails] = useState<SystemHealthDetails | null>(null);
  const [performanceMetrics, setPerformanceMetrics] = useState<PerformanceMetrics | null>(null);
  const [healthHistory, setHealthHistory] = useState<SystemHealthDetails[]>([]);
  
  const [selectedTimeRange, setSelectedTimeRange] = useState<'1h' | '24h' | '7d' | '30d'>('24h');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load system health and performance metrics
  const loadSystemHealth = async () => {
    try {
      const [healthDetails, metrics] = await Promise.all([
        systemHealthMonitor.checkSystemHealth(),
        systemHealthMonitor.getPerformanceMetrics()
      ]);
      
      setSystemHealthDetails(healthDetails);
      setPerformanceMetrics(metrics);
      setHealthHistory(systemHealthMonitor.getHealthHistory());
      
      // Generate alerts based on system health
      generateSystemHealthAlerts(healthDetails);
    } catch (error) {
      console.error('Error loading system health:', error);
    }
  };

  // Generate alerts based on system health
  const generateSystemHealthAlerts = (health: SystemHealthDetails) => {
    const newAlerts: AlertItem[] = [];
    
    // Check each system component
    Object.entries(health).forEach(([system, data]) => {
      if (data.status === 'critical') {
        newAlerts.push({
          id: `health_critical_${system}_${Date.now()}`,
          type: 'error',
          title: `Critical ${system.charAt(0).toUpperCase() + system.slice(1)} Issue`,
          message: data.details,
          timestamp: new Date(),
          actionRequired: true,
          acknowledged: false
        });
      } else if (data.status === 'warning') {
        newAlerts.push({
          id: `health_warning_${system}_${Date.now()}`,
          type: 'warning',
          title: `${system.charAt(0).toUpperCase() + system.slice(1)} Warning`,
          message: data.details,
          timestamp: new Date(),
          actionRequired: false,
          acknowledged: false
        });
      }
    });
    
    // Only add alerts that don't already exist
    const existingAlertIds = new Set(alerts.map(alert => alert.id));
    const uniqueNewAlerts = newAlerts.filter(alert => !existingAlertIds.has(alert.id));
    
    if (uniqueNewAlerts.length > 0) {
      setAlerts(prev => [...prev, ...uniqueNewAlerts].slice(-20));
    }
  };

  // Load dashboard metrics
  const loadMetrics = async () => {
    try {
      setIsLoading(true);
      
      // Simulate loading real-time data
      const totalRevenue = COLLECTIONS.reduce((sum, collection) => {
        const minted = parseInt(localStorage.getItem(`${collection.id}_minted`) || '0');
        return sum + (minted * collection.basePrice);
      }, 0);
      
      const totalMinted = COLLECTIONS.reduce((sum, collection) => {
        const minted = parseInt(localStorage.getItem(`${collection.id}_minted`) || '0');
        return sum + minted;
      }, 0);
      
      const collectionProgress: any = {};
      COLLECTIONS.forEach(collection => {
        const minted = parseInt(localStorage.getItem(`${collection.id}_minted`) || '0');
        collectionProgress[collection.id] = {
          minted,
          total: collection.totalSupply,
          percentage: (minted / collection.totalSupply) * 100,
          revenue: minted * collection.basePrice
        };
      });
      
      // Generate mock data for demo purposes
      const todayRevenue = totalRevenue * 0.1; // 10% of total as today
      const avgRevenuePerDay = totalRevenue / 30; // Assuming 30 days of activity
      const revenueGrowth = Math.random() * 20 - 10; // -10% to +10%
      
      const updatedMetrics: DashboardMetrics = {
        totalRevenue,
        todayRevenue,
        avgRevenuePerDay,
        revenueGrowth,
        projectedMonthlyRevenue: avgRevenuePerDay * 30,
        totalNFTsMinted: totalMinted,
        todayMints: Math.floor(totalMinted * 0.05), // 5% as today's mints
        avgMintsPerDay: Math.floor(totalMinted / 30),
        mintingVelocity: Math.floor(Math.random() * 50) + 10,
        collectionProgress,
        totalUsers: Math.floor(totalMinted * 0.8), // Assuming 80% unique users
        activeUsers: Math.floor(totalMinted * 0.3),
        newUsersToday: Math.floor(Math.random() * 50) + 10,
        userGrowthRate: Math.random() * 15 + 5,
        topSpenders: [
          { address: '8KPp3DCjvYRCTCQhFWVK1FEjbXvr16hSKdXQpB8TXsi4', totalSpent: 25.5, mintCount: 8 },
          { address: 'BssdgQR7kqaDzxhnuKMyKv6euApJDg53S8z97iqYktmS', totalSpent: 18.2, mintCount: 6 },
          { address: 'FHX9LkdiVAvtewsWozXpXGANToVFo7ya7YG6E43kCUxL', totalSpent: 12.8, mintCount: 4 }
        ],
        systemStatus: 'operational',
        uptime: 99.95,
        avgResponseTime: 95,
        errorRate: 0.05,
        activeConnections: Math.floor(Math.random() * 500) + 100,
        floorPrices: {
          common: 0.5,
          rare: 0.8,
          epic: 1.5,
          legendary: 2.8
        },
        tradingVolume: totalRevenue * 0.3,
        marketCapitalization: totalRevenue * 1.5,
        holderDistribution: {
          whales: Math.floor(totalMinted * 0.05),
          dolphins: Math.floor(totalMinted * 0.25),
          fish: Math.floor(totalMinted * 0.7)
        },
        securityEvents: parseInt(localStorage.getItem('vntg_security_events_count') || '0'),
        failedAttempts: Math.floor(Math.random() * 10),
        suspiciousActivity: Math.floor(Math.random() * 5),
        emergencyActions: parseInt(localStorage.getItem('vntg_emergency_actions_count') || '0')
      };
      
      setMetrics(updatedMetrics);
      setLastUpdate(new Date());
      
      // Generate sample alerts
      generateAlerts(updatedMetrics);
      
    } catch (error) {
      console.error('Error loading dashboard metrics:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Generate system alerts based on metrics
  const generateAlerts = (currentMetrics: DashboardMetrics) => {
    const newAlerts: AlertItem[] = [];
    
    // Revenue alerts
    if (currentMetrics.revenueGrowth < -5) {
      newAlerts.push({
        id: `revenue_decline_${Date.now()}`,
        type: 'warning',
        title: 'Revenue Decline',
        message: `Revenue has declined by ${Math.abs(currentMetrics.revenueGrowth).toFixed(1)}% compared to previous period`,
        timestamp: new Date(),
        actionRequired: true,
        acknowledged: false
      });
    }
    
    // Minting velocity alerts
    if (currentMetrics.mintingVelocity < 5) {
      newAlerts.push({
        id: `low_minting_${Date.now()}`,
        type: 'warning',
        title: 'Low Minting Activity',
        message: 'Minting velocity is below expected threshold',
        timestamp: new Date(),
        actionRequired: true,
        acknowledged: false
      });
    }
    
    // Security alerts
    if (currentMetrics.securityEvents > 10) {
      newAlerts.push({
        id: `security_events_${Date.now()}`,
        type: 'error',
        title: 'High Security Activity',
        message: `${currentMetrics.securityEvents} security events detected today`,
        timestamp: new Date(),
        actionRequired: true,
        acknowledged: false
      });
    }
    
    // System health alerts
    if (currentMetrics.uptime < 99.5) {
      newAlerts.push({
        id: `uptime_low_${Date.now()}`,
        type: 'error',
        title: 'System Uptime Low',
        message: `System uptime is ${currentMetrics.uptime}%, below 99.5% target`,
        timestamp: new Date(),
        actionRequired: true,
        acknowledged: false
      });
    }
    
    // Collection completion alerts
    Object.entries(currentMetrics.collectionProgress).forEach(([collectionId, progress]) => {
      if (progress.percentage > 90 && progress.percentage < 100) {
        newAlerts.push({
          id: `collection_near_complete_${collectionId}_${Date.now()}`,
          type: 'info',
          title: 'Collection Near Completion',
          message: `${collectionId.toUpperCase()} collection is ${progress.percentage.toFixed(1)}% complete`,
          timestamp: new Date(),
          actionRequired: false,
          acknowledged: false
        });
      }
    });
    
    // Only add alerts that don't already exist
    const existingAlertIds = new Set(alerts.map(alert => alert.id));
    const uniqueNewAlerts = newAlerts.filter(alert => !existingAlertIds.has(alert.id));
    
    if (uniqueNewAlerts.length > 0) {
      setAlerts(prev => [...prev, ...uniqueNewAlerts].slice(-20)); // Keep only last 20 alerts
    }
  };

  // Acknowledge alert
  const acknowledgeAlert = (alertId: string) => {
    setAlerts(prev => prev.map(alert => 
      alert.id === alertId ? { ...alert, acknowledged: true } : alert
    ));
  };

  // Clear all alerts
  const clearAllAlerts = () => {
    setAlerts([]);
  };

  // Use custom hooks
  useAutoCleanupMessage(success, error, setSuccess, setError);
  
  useAsyncEffect(async () => {
    await Promise.all([
      loadMetrics(),
      loadSystemHealth()
    ]);
    
    if (autoRefresh) {
      const interval = setInterval(async () => {
        await Promise.all([
          loadMetrics(),
          loadSystemHealth()
        ]);
      }, 30000);
      
      return () => clearInterval(interval);
    }
    return undefined;
  }, [autoRefresh, selectedTimeRange]);

  // Format currency
  const formatCurrency = (amount: number) => {
    return `${amount.toFixed(2)} SOL`;
  };

  // Format percentage
  const formatPercentage = (value: number) => {
    const sign = value >= 0 ? '+' : '';
    return `${sign}${value.toFixed(1)}%`;
  };

  // Get status color
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'operational':
      case 'healthy':
        return 'text-green-400';
      case 'warning':
      case 'degraded':
        return 'text-yellow-400';
      case 'critical':
      case 'incident':
        return 'text-red-400';
      default:
        return 'text-gray-400';
    }
  };

  // Get metric change color
  const getChangeColor = (value: number) => {
    if (value > 0) return 'text-green-400';
    if (value < 0) return 'text-red-400';
    return 'text-gray-400';
  };

  if (!checkPermission('view', 'analytics')) {
    return (
      <div className="p-6">
        <div className="bg-red-900 border border-red-700 rounded-lg p-8 text-center">
          <h2 className="text-red-300 text-xl font-bold mb-2">Access Denied</h2>
          <p className="text-red-200">You don't have permission to view dashboard analytics.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Quick Minting Controls */}
      <QuickMintingControls />
      
      {/* Header with Controls */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-400 mt-1">
            Real-time platform metrics and analytics
          </p>
        </div>
        
        <div className="flex items-center space-x-4">
          <select
            value={selectedTimeRange}
            onChange={(e) => setSelectedTimeRange(e.target.value as any)}
            className="px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
          >
            <option value="1h">Last Hour</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
          
          <label className="flex items-center text-gray-300">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="mr-2"
            />
            Auto-refresh
          </label>
          
          <button
            onClick={loadMetrics}
            disabled={isLoading}
            className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white px-4 py-2 rounded"
          >
            {isLoading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* System Status Banner */}
      <div className={`rounded-lg p-4 ${
        metrics.systemStatus === 'operational' ? 'bg-green-900 border-green-700' :
        metrics.systemStatus === 'degraded' ? 'bg-yellow-900 border-yellow-700' :
        'bg-red-900 border-red-700'
      } border`}>
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className={`w-3 h-3 rounded-full ${
              metrics.systemStatus === 'operational' ? 'bg-green-400' :
              metrics.systemStatus === 'degraded' ? 'bg-yellow-400' :
              'bg-red-400'
            }`}></div>
            <span className="text-white font-semibold">
              System Status: {metrics.systemStatus.charAt(0).toUpperCase() + metrics.systemStatus.slice(1)}
            </span>
          </div>
          <div className="text-sm text-gray-300">
            Last updated: {lastUpdate.toLocaleTimeString()}
          </div>
        </div>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Revenue */}
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Total Revenue</p>
              <p className="text-2xl font-bold text-white">{formatCurrency(metrics.totalRevenue)}</p>
              <p className={`text-sm ${getChangeColor(metrics.revenueGrowth)}`}>
                {formatPercentage(metrics.revenueGrowth)} vs last period
              </p>
            </div>
            <div className="bg-green-600 p-3 rounded-full">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
            </div>
          </div>
        </div>

        {/* Total NFTs Minted */}
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Total NFTs Minted</p>
              <p className="text-2xl font-bold text-white">{metrics.totalNFTsMinted.toLocaleString()}</p>
              <p className="text-sm text-blue-400">
                {metrics.todayMints} minted today
              </p>
            </div>
            <div className="bg-blue-600 p-3 rounded-full">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Active Users */}
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Active Users</p>
              <p className="text-2xl font-bold text-white">{metrics.activeUsers.toLocaleString()}</p>
              <p className="text-sm text-purple-400">
                {formatPercentage(metrics.userGrowthRate)} growth
              </p>
            </div>
            <div className="bg-purple-600 p-3 rounded-full">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
              </svg>
            </div>
          </div>
        </div>

        {/* System Uptime */}
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">System Uptime</p>
              <p className="text-2xl font-bold text-white">{metrics.uptime.toFixed(2)}%</p>
              <p className="text-sm text-green-400">
                {metrics.avgResponseTime}ms avg response
              </p>
            </div>
            <div className="bg-green-600 p-3 rounded-full">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Collection Progress with Minting Controls */}
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white">Collection Progress & Controls</h2>
          <div className="text-sm text-gray-400">
            Click buttons to pause/resume individual collections
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {COLLECTIONS.map((collection) => {
            const progress = metrics.collectionProgress[collection.id] || { 
              minted: 0, total: collection.totalSupply, percentage: 0, revenue: 0 
            };
            
            // Check if this collection is currently paused (check BOTH systems)
            const isMintingEnabledNew = localStorage.getItem(`vntg_minting_enabled_${collection.id}`) !== 'false';
            const isMintingEnabledOld = localStorage.getItem(`vntg_active_${collection.id}`) !== 'false';
            const isMintingEnabled = isMintingEnabledNew && isMintingEnabledOld; // Must be enabled in BOTH systems
            
            const pauseReason = localStorage.getItem(`vntg_pause_reason_${collection.id}`);
            const currentPhase = localStorage.getItem(`vntg_current_phase_${collection.id}`);
            const isEmergencyPaused = localStorage.getItem('vntg_emergency_paused') === 'true';
            
            return (
              <div key={collection.id} className="bg-gray-700 rounded-lg p-4">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-white font-semibold">{collection.rarity}</h3>
                  <span className="text-gray-400 text-sm">
                    {progress.minted}/{progress.total}
                  </span>
                </div>

                {/* Collection Status Indicator */}
                <div className="mb-3">
                  {isEmergencyPaused ? (
                    <div className="bg-red-900 border border-red-700 rounded px-2 py-1">
                      <p className="text-red-300 text-xs font-medium">🚨 EMERGENCY PAUSE</p>
                    </div>
                  ) : !isMintingEnabled ? (
                    <div className="bg-orange-900 border border-orange-700 rounded px-2 py-1">
                      <p className="text-orange-300 text-xs font-medium">⏸️ PAUSED</p>
                      {pauseReason && (
                        <p className="text-orange-200 text-xs mt-1 truncate" title={pauseReason}>
                          {pauseReason}
                        </p>
                      )}
                    </div>
                  ) : currentPhase ? (
                    <div className="bg-green-900 border border-green-700 rounded px-2 py-1">
                      <p className="text-green-300 text-xs font-medium">✅ ACTIVE</p>
                      <p className="text-green-200 text-xs">Phase: {currentPhase.toUpperCase()}</p>
                    </div>
                  ) : (
                    <div className="bg-gray-900 border border-gray-700 rounded px-2 py-1">
                      <p className="text-gray-400 text-xs">⏹️ INACTIVE</p>
                    </div>
                  )}
                </div>
                
                <div className="w-full bg-gray-600 rounded-full h-2 mb-3">
                  <div 
                    className={`h-2 rounded-full bg-gradient-to-r ${
                      collection.rarity === 'COMMON' ? 'from-green-400 to-blue-500' :
                      collection.rarity === 'RARE' ? 'from-blue-400 to-purple-500' :
                      collection.rarity === 'EPIC' ? 'from-purple-400 to-pink-500' :
                      'from-yellow-400 to-red-500'
                    }`}
                    style={{ width: `${progress.percentage}%` }}
                  />
                </div>
                
                <div className="flex justify-between text-sm mb-4">
                  <span className="text-gray-400">{progress.percentage.toFixed(1)}%</span>
                  <span className="text-green-400">{formatCurrency(progress.revenue)}</span>
                </div>

                {/* Individual Collection Controls */}
                <div className="space-y-2">
                  {!isEmergencyPaused && (
                    <>
                      {isMintingEnabled ? (
                        <button
                          onClick={() => {
                            if (window.confirm(`Pause ${collection.rarity} collection minting?\n\nThis will prevent users from minting this collection until resumed.`)) {
                              // Set BOTH new and old storage keys for compatibility
                              localStorage.setItem(`vntg_minting_enabled_${collection.id}`, 'false');
                              localStorage.setItem(`vntg_active_${collection.id}`, 'false'); // Old system compatibility
                              localStorage.setItem(`vntg_pause_reason_${collection.id}`, 'Minting Paused');
                              localStorage.setItem(`vntg_pause_timestamp_${collection.id}`, Date.now().toString());
                              
                              logSecurityEvent({
                                type: 'admin_action',
                                details: {
                                  action: 'collection_pause',
                                  collection: collection.id,
                                  rarity: collection.rarity,
                                  reason: 'Admin manual pause'
                                },
                                severity: 'medium'
                              });
                              
                              // Trigger refresh
                              loadMetrics();
                            }
                          }}
                          className="w-full bg-red-600 hover:bg-red-700 text-white py-2 px-3 rounded text-sm font-medium transition-colors"
                        >
                          ⏸️ Pause {collection.rarity}
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            if (window.confirm(`Resume ${collection.rarity} collection minting?\n\nUsers will be able to mint this collection again.\n\nDefault phase will be set to PUBLIC.`)) {
                              // Set BOTH new and old storage keys for compatibility
                              localStorage.setItem(`vntg_minting_enabled_${collection.id}`, 'true');
                              localStorage.setItem(`vntg_active_${collection.id}`, 'true'); // Old system compatibility
                              
                              // Set default phase to PUBLIC when resuming (so users can mint immediately)
                              localStorage.setItem(`vntg_current_phase_${collection.id}`, 'public');
                              localStorage.setItem(`vntg_phase_start_time_${collection.id}`, Date.now().toString());
                              
                              // Clear pause reasons
                              localStorage.removeItem(`vntg_pause_reason_${collection.id}`);
                              localStorage.removeItem(`vntg_pause_timestamp_${collection.id}`);
                              
                              logSecurityEvent({
                                type: 'admin_action',
                                details: {
                                  action: 'collection_resume',
                                  collection: collection.id,
                                  rarity: collection.rarity,
                                  reason: 'Admin manual resume with PUBLIC phase',
                                  phase: 'public'
                                },
                                severity: 'medium'
                              });
                              
                              // Trigger refresh
                              loadMetrics();
                            }
                          }}
                          className="w-full bg-green-600 hover:bg-green-700 text-white py-2 px-3 rounded text-sm font-medium transition-colors"
                        >
                          ▶️ Resume {collection.rarity}
                        </button>
                      )}

                      {/* Quick Phase Activation (only when collection is active) */}
                      {isMintingEnabled && !currentPhase && (
                        <div className="grid grid-cols-3 gap-1">
                          <button
                            onClick={() => {
                              localStorage.setItem(`vntg_current_phase_${collection.id}`, 'gtd');
                              localStorage.setItem(`vntg_phase_start_time_${collection.id}`, Date.now().toString());
                              loadMetrics();
                            }}
                            className="bg-green-700 hover:bg-green-800 text-white py-1 px-1 rounded text-xs font-medium"
                          >
                            GTD
                          </button>
                          <button
                            onClick={() => {
                              localStorage.setItem(`vntg_current_phase_${collection.id}`, 'fcfs');
                              localStorage.setItem(`vntg_phase_start_time_${collection.id}`, Date.now().toString());
                              loadMetrics();
                            }}
                            className="bg-blue-700 hover:bg-blue-800 text-white py-1 px-1 rounded text-xs font-medium"
                          >
                            FCFS
                          </button>
                          <button
                            onClick={() => {
                              localStorage.setItem(`vntg_current_phase_${collection.id}`, 'public');
                              localStorage.setItem(`vntg_phase_start_time_${collection.id}`, Date.now().toString());
                              loadMetrics();
                            }}
                            className="bg-purple-700 hover:bg-purple-800 text-white py-1 px-1 rounded text-xs font-medium"
                          >
                            PUBLIC
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  {/* Emergency Override (only shown during emergency) */}
                  {isEmergencyPaused && (
                    <div className="text-center">
                      <p className="text-red-400 text-xs mb-2">Minting Paused</p>
                      <p className="text-gray-500 text-xs">Use emergency controls to resume</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Global Collection Controls */}
        <div className="mt-6 pt-6 border-t border-gray-700">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-semibold text-white">Global Collection Controls</h3>
              <p className="text-gray-400 text-sm">Apply actions to all collections at once</p>
            </div>
            <div className="flex space-x-3">
              {/* Quick Fix for Missing Phases */}
              <button
                onClick={() => {
                  if (window.confirm('🚀 ACTIVATE PUBLIC PHASE FOR ALL?\n\nThis will set PUBLIC phase for all active collections so users can mint immediately.')) {
                    COLLECTIONS.forEach(collection => {
                      const isActive = localStorage.getItem(`vntg_active_${collection.id}`) === 'true' && 
                                      localStorage.getItem(`vntg_minting_enabled_${collection.id}`) !== 'false';
                      
                      if (isActive) {
                        // Set PUBLIC phase for all active collections
                        localStorage.setItem(`vntg_current_phase_${collection.id}`, 'public');
                        localStorage.setItem(`vntg_phase_start_time_${collection.id}`, Date.now().toString());
                      }
                    });
                    
                    logSecurityEvent({
                      type: 'admin_action',
                      details: { action: 'activate_public_phase_all' },
                      severity: 'medium'
                    });
                    
                    loadMetrics();
                  }
                }}
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded font-medium"
              >
                🚀 Activate PUBLIC Phase
              </button>

              <button
                onClick={() => {
                  if (window.confirm('⚠️ PAUSE ALL COLLECTIONS?\n\nThis will stop minting for ALL collections immediately.')) {
                    COLLECTIONS.forEach(collection => {
                      // Set BOTH new and old storage keys for compatibility
                      localStorage.setItem(`vntg_minting_enabled_${collection.id}`, 'false');
                      localStorage.setItem(`vntg_active_${collection.id}`, 'false'); // Old system compatibility
                      localStorage.setItem(`vntg_pause_reason_${collection.id}`, 'Minting Paused');
                    });
                    
                    logSecurityEvent({
                      type: 'admin_action',
                      details: { action: 'all_collections_pause' },
                      severity: 'high'
                    });
                    
                    loadMetrics();
                  }
                }}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded font-medium"
              >
                ⏸️ Pause All
              </button>
              <button
                onClick={() => {
                  if (window.confirm('Resume all collections?\n\nThis will enable minting for all collections.\n\nAll collections will be set to PUBLIC phase.')) {
                    COLLECTIONS.forEach(collection => {
                      // Set BOTH new and old storage keys for compatibility
                      localStorage.setItem(`vntg_minting_enabled_${collection.id}`, 'true');
                      localStorage.setItem(`vntg_active_${collection.id}`, 'true'); // Old system compatibility
                      
                      // Set default phase to PUBLIC for all collections
                      localStorage.setItem(`vntg_current_phase_${collection.id}`, 'public');
                      localStorage.setItem(`vntg_phase_start_time_${collection.id}`, Date.now().toString());
                      
                      // Clear pause reasons
                      localStorage.removeItem(`vntg_pause_reason_${collection.id}`);
                      localStorage.removeItem(`vntg_pause_timestamp_${collection.id}`);
                    });
                    
                    logSecurityEvent({
                      type: 'admin_action',
                      details: { action: 'all_collections_resume_with_public_phase' },
                      severity: 'medium'
                    });
                    
                    loadMetrics();
                  }
                }}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded font-medium"
              >
                ▶️ Resume All
              </button>
            </div>
          </div>
        </div>
      </div>


      {/* Enhanced System Health */}
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white">System Health</h2>
          <div className="flex items-center space-x-4">
            <div className="text-sm text-gray-400">
              Last check: {systemHealthDetails ? systemHealthMonitor.getLastCheckTime().toLocaleTimeString() : 'Never'}
            </div>
            <button
              onClick={loadSystemHealth}
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-3 py-1 rounded text-sm"
            >
              {isLoading ? 'Checking...' : 'Check Now'}
            </button>
          </div>
        </div>

        {systemHealthDetails ? (
          <>
            {/* System Components Health */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
              {Object.entries(systemHealthDetails).map(([system, data]) => (
                <div key={system} className="bg-gray-700 rounded-lg p-4 text-center">
                  <div className={`w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center ${
                    data.status === 'healthy' ? 'bg-green-600' :
                    data.status === 'warning' ? 'bg-yellow-600' :
                    'bg-red-600'
                  }`}>
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {data.status === 'healthy' ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      ) : data.status === 'warning' ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      )}
                    </svg>
                  </div>
                  <p className="text-white font-medium capitalize">{system}</p>
                  <p className={`text-xs mb-2 ${getStatusColor(data.status)}`}>
                    {data.status.charAt(0).toUpperCase() + data.status.slice(1)}
                  </p>
                  
                  {/* Detailed metrics */}
                  <div className="text-xs text-gray-400 space-y-1">
                    {system === 'blockchain' && (
                      <>
                        <p>Block: {data.blockHeight.toLocaleString()}</p>
                        <p>Response: {data.responseTime}ms</p>
                      </>
                    )}
                    {system === 'database' && (
                      <>
                        <p>Ops: {data.operations}</p>
                        <p>Errors: {data.errors}</p>
                      </>
                    )}
                    {system === 'api' && (
                      <>
                        <p>Success: {data.successRate.toFixed(1)}%</p>
                        <p>Requests: {data.totalRequests}</p>
                      </>
                    )}
                    {system === 'storage' && (
                      <>
                        <p>Ops: {data.operations}</p>
                        <p>Avg: {data.avgResponseTime.toFixed(0)}ms</p>
                      </>
                    )}
                    {system === 'network' && (
                      <>
                        <p>Latency: {data.latency}ms</p>
                        <p>Stability: {data.stability.toFixed(1)}%</p>
                      </>
                    )}
                  </div>
                  
                  {/* Status details on hover */}
                  <div className="mt-2">
                    <p className="text-xs text-gray-500 truncate" title={data.details}>
                      {data.details}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Performance Metrics */}
            {performanceMetrics && (
              <div className="bg-gray-700 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-white mb-4">Performance Metrics</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
                  <div className="text-center">
                    <p className="text-gray-400 text-xs">Uptime</p>
                    <p className="text-green-400 font-bold">{performanceMetrics.uptime.toFixed(2)}%</p>
                  </div>
                  <div className="text-center">
                    <p className="text-gray-400 text-xs">Avg Response</p>
                    <p className="text-blue-400 font-bold">{performanceMetrics.avgResponseTime.toFixed(0)}ms</p>
                  </div>
                  <div className="text-center">
                    <p className="text-gray-400 text-xs">Error Rate</p>
                    <p className="text-yellow-400 font-bold">{performanceMetrics.errorRate.toFixed(2)}%</p>
                  </div>
                  <div className="text-center">
                    <p className="text-gray-400 text-xs">Throughput</p>
                    <p className="text-purple-400 font-bold">{performanceMetrics.throughput}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-gray-400 text-xs">Connections</p>
                    <p className="text-cyan-400 font-bold">{performanceMetrics.activeConnections}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-gray-400 text-xs">Memory</p>
                    <p className="text-orange-400 font-bold">{performanceMetrics.memoryUsage.toFixed(1)}%</p>
                  </div>
                  <div className="text-center">
                    <p className="text-gray-400 text-xs">CPU</p>
                    <p className="text-red-400 font-bold">{performanceMetrics.cpuUsage.toFixed(1)}%</p>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto mb-4"></div>
            <p className="text-gray-400">Loading system health...</p>
          </div>
        )}
      </div>

      {/* Recent Activity & Top Performers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Spenders */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-bold text-white mb-6">Top Spenders</h2>
          <div className="space-y-4">
            {metrics.topSpenders.map((spender, index) => (
              <div key={spender.address} className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="bg-purple-600 rounded-full w-8 h-8 flex items-center justify-center text-white font-bold text-sm">
                    {index + 1}
                  </div>
                  <div>
                    <p className="text-white font-medium">
                      {spender.address.slice(0, 8)}...{spender.address.slice(-8)}
                    </p>
                    <p className="text-gray-400 text-sm">{spender.mintCount} NFTs</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-green-400 font-semibold">
                    {formatCurrency(spender.totalSpent)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Market Overview */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-bold text-white mb-6">Market Overview</h2>
          <div className="space-y-4">
            <div className="flex justify-between">
              <span className="text-gray-400">Trading Volume</span>
              <span className="text-white font-semibold">{formatCurrency(metrics.tradingVolume)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Market Cap</span>
              <span className="text-white font-semibold">{formatCurrency(metrics.marketCapitalization)}</span>
            </div>
            <div className="space-y-2">
              <p className="text-gray-400 text-sm">Floor Prices</p>
              {Object.entries(metrics.floorPrices).map(([collection, price]) => (
                <div key={collection} className="flex justify-between">
                  <span className="text-gray-300 capitalize">{collection}</span>
                  <span className="text-green-400">{formatCurrency(price)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};