// Live Supply Dashboard - Real-time Mint Progress Tracking
import React, { useState, useEffect } from 'react';
import { CANDY_MACHINE_CONFIGS, CollectionType } from '../../config/candy-machines';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { getLiveMonitoringSystem, LiveMetrics, MintEvent } from '../../utils/liveMonitoring';

interface MintProgress {
  collection: CollectionType;
  name: string;
  totalSupply: number;
  totalMinted: number;
  currentPhase: 'gtd' | 'fcfs' | 'public' | 'ended';
  phaseSupply: number;
  phaseMinted: number;
  mintRate: number; // mints per minute
  estimatedTimeToComplete: string;
  price: number;
  revenue: number;
  isActive: boolean;
}

interface LiveStats {
  totalCollections: number;
  activeCollections: number;
  totalRevenue: number;
  totalMinted: number;
  totalSupply: number;
  avgMintRate: number;
}

export const LiveSupplyDashboard: React.FC = () => {
  const { } = useAdminAuth();
  
  const [mintProgress, setMintProgress] = useState<MintProgress[]>([]);
  const [liveStats, setLiveStats] = useState<LiveStats>({
    totalCollections: 0,
    activeCollections: 0,
    totalRevenue: 0,
    totalMinted: 0,
    totalSupply: 0,
    avgMintRate: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  // const [liveMetrics, setLiveMetrics] = useState<LiveMetrics | null>(null);
  // const [recentMints, setRecentMints] = useState<MintEvent[]>([]);
  const [monitoringActive, setMonitoringActive] = useState(false);

  // Load mint progress data
  const loadMintProgress = () => {
    const progress: MintProgress[] = [];
    let totalRevenue = 0;
    let totalMinted = 0;
    let totalSupply = 0;
    let activeCollections = 0;

    Object.entries(CANDY_MACHINE_CONFIGS).forEach(([id, config]) => {
      const collectionId = id as CollectionType;
      
      // Get collection data
      const totalCollectionMinted = parseInt(localStorage.getItem(`${collectionId}_minted`) || '0');
      const currentPhase = (localStorage.getItem(`vntg_current_phase_${collectionId}`) || 'ended') as any;
      const isActive = localStorage.getItem(`vntg_active_${collectionId}`) !== 'false';
      const price = parseFloat(localStorage.getItem(`vntg_price_${collectionId}`) || config.price.toString());
      
      // Get phase-specific data
      let phaseSupply = 0;
      let phaseMinted = 0;
      
      if (currentPhase !== 'ended') {
        switch (currentPhase) {
          case 'gtd':
            phaseSupply = 500;
            phaseMinted = parseInt(localStorage.getItem(`vntg_phase_gtd_minted_${collectionId}`) || '0');
            break;
          case 'fcfs':
            phaseSupply = 750;
            phaseMinted = parseInt(localStorage.getItem(`vntg_phase_fcfs_minted_${collectionId}`) || '0');
            break;
          case 'public':
            phaseSupply = config.supply - 500 - 750;
            phaseMinted = parseInt(localStorage.getItem(`vntg_phase_public_minted_${collectionId}`) || '0');
            break;
        }
      }

      // Calculate mint rate (simplified - based on recent activity)
      const mintHistory = JSON.parse(localStorage.getItem(`vntg_mint_history_${collectionId}`) || '[]');
      const recentMints = mintHistory.filter((timestamp: number) => 
        Date.now() - timestamp < 10 * 60 * 1000 // Last 10 minutes
      );
      const mintRate = recentMints.length / 10; // mints per minute

      // Estimate time to complete current phase
      const remainingInPhase = phaseSupply - phaseMinted;
      const estimatedMinutes = mintRate > 0 ? remainingInPhase / mintRate : 0;
      const estimatedTimeToComplete = mintRate > 0 && remainingInPhase > 0 
        ? `${Math.ceil(estimatedMinutes)}m`
        : currentPhase === 'ended' ? 'Complete' : 'Unknown';

      const collectionRevenue = totalCollectionMinted * price;
      totalRevenue += collectionRevenue;
      totalMinted += totalCollectionMinted;
      totalSupply += config.supply;
      
      if (isActive && currentPhase !== 'ended') {
        activeCollections++;
      }

      progress.push({
        collection: collectionId,
        name: config.name,
        totalSupply: config.supply,
        totalMinted: totalCollectionMinted,
        currentPhase,
        phaseSupply,
        phaseMinted,
        mintRate,
        estimatedTimeToComplete,
        price,
        revenue: collectionRevenue,
        isActive
      });
    });

    // Calculate average mint rate
    const avgMintRate = progress.reduce((sum, p) => sum + p.mintRate, 0) / progress.length;

    setMintProgress(progress);
    setLiveStats({
      totalCollections: progress.length,
      activeCollections,
      totalRevenue,
      totalMinted,
      totalSupply,
      avgMintRate
    });
    setLastUpdate(new Date());
  };

  // FIXED: Replace 30s polling with realtime subscriptions
  useEffect(() => {
    // Non-async initialization
    loadMintProgress();
    setIsLoading(false);
    
    const setupRealtimeUpdates = async () => {
      const { supabase } = await import('../../lib/supabase');
      
      const subscription = supabase
        .channel('live-supply-updates')
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'mint_transactions'
        }, (payload) => {
          console.log('🔄 LiveSupply: New mint detected:', payload);
          loadMintProgress();
          setLastUpdate(new Date());
        })
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'collections'
        }, (payload) => {
          console.log('🔄 LiveSupply: Collection updated:', payload);
          loadMintProgress();
          setLastUpdate(new Date());
        })
        .subscribe();

      return () => subscription.unsubscribe();
    };
    
    setupRealtimeUpdates().catch(console.error);
    
    // Return undefined to satisfy TypeScript
    return undefined;
  }, []);

  // Initialize live monitoring system
  useEffect(() => {
    const monitoringSystem = getLiveMonitoringSystem(false); // Use polling mode for now
    
    // Event handler for live updates
    const handleLiveUpdate = (data: { type: string; payload: any }) => {
      switch (data.type) {
        case 'metrics':
          // setLiveMetrics(data.payload);
          setLastUpdate(new Date());
          break;
        case 'mint':
          // setRecentMints(prev => [data.payload, ...prev.slice(0, 9)]); // Keep last 10
          loadMintProgress(); // Refresh progress
          break;
        case 'phase_change':
        case 'price_update':
          loadMintProgress(); // Refresh progress
          break;
        case 'error':
          console.error('Live monitoring error:', data.payload);
          break;
      }
    };

    // Start monitoring
    monitoringSystem.addEventListener(handleLiveUpdate);
    monitoringSystem.startMonitoring();
    setMonitoringActive(true);

    return () => {
      monitoringSystem.removeEventListener(handleLiveUpdate);
      monitoringSystem.stopMonitoring();
      setMonitoringActive(false);
    };
  }, []);

  // Format currency
  const formatSOL = (amount: number) => `${amount.toFixed(2)} SOL`;

  // Get phase color
  const getPhaseColor = (phase: string) => {
    switch (phase) {
      case 'gtd': return 'text-green-400 bg-green-900';
      case 'fcfs': return 'text-blue-400 bg-blue-900';
      case 'public': return 'text-purple-400 bg-purple-900';
      default: return 'text-gray-400 bg-gray-700';
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Live Stats */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <div>
            <div className="flex items-center space-x-3">
              <h2 className="text-2xl font-bold text-white">📊 Live Supply Dashboard</h2>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                monitoringActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}>
                {monitoringActive ? '🟢 Live' : '🔴 Offline'}
              </span>
            </div>
            <p className="text-gray-400 mt-1">Real-time mint progress and revenue tracking</p>
          </div>
          <div className="text-right">
            <div className="text-sm text-gray-400">Last Updated</div>
            <div className="text-white font-medium">{lastUpdate.toLocaleTimeString()}</div>
            <div className="flex items-center mt-1">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse mr-2"></div>
              <span className="text-xs text-green-400">Live</span>
            </div>
          </div>
        </div>

        {/* Global Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-6">
          <div className="bg-gray-700 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-white">{liveStats.activeCollections}</div>
            <div className="text-sm text-gray-400">Active Collections</div>
          </div>
          <div className="bg-gray-700 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-green-400">{formatSOL(liveStats.totalRevenue)}</div>
            <div className="text-sm text-gray-400">Total Revenue</div>
          </div>
          <div className="bg-gray-700 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-blue-400">{liveStats.totalMinted}</div>
            <div className="text-sm text-gray-400">Total Minted</div>
          </div>
          <div className="bg-gray-700 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-purple-400">{liveStats.totalSupply}</div>
            <div className="text-sm text-gray-400">Total Supply</div>
          </div>
          <div className="bg-gray-700 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-yellow-400">
              {((liveStats.totalMinted / liveStats.totalSupply) * 100).toFixed(1)}%
            </div>
            <div className="text-sm text-gray-400">Overall Progress</div>
          </div>
          <div className="bg-gray-700 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-orange-400">{liveStats.avgMintRate.toFixed(1)}</div>
            <div className="text-sm text-gray-400">Avg Rate/min</div>
          </div>
        </div>
      </div>

      {/* Collection Progress Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {mintProgress.map((progress) => (
          <div key={progress.collection} className="bg-gray-700 rounded-lg p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-white">{progress.name}</h3>
              <div className="flex items-center space-x-2">
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  progress.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                }`}>
                  {progress.isActive ? 'Active' : 'Inactive'}
                </span>
                <span className={`px-2 py-1 rounded text-xs font-medium ${getPhaseColor(progress.currentPhase)}`}>
                  {progress.currentPhase === 'ended' ? 'Not Started' : progress.currentPhase.toUpperCase()}
                </span>
              </div>
            </div>

            {/* Overall Progress */}
            <div className="mb-4">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-300">Overall Progress</span>
                <span className="text-white font-medium">
                  {progress.totalMinted}/{progress.totalSupply}
                </span>
              </div>
              <div className="w-full bg-gray-600 rounded-full h-3">
                <div 
                  className="bg-gradient-to-r from-purple-500 to-blue-500 h-3 rounded-full transition-all duration-300"
                  style={{ width: `${(progress.totalMinted / progress.totalSupply) * 100}%` }}
                ></div>
              </div>
              <div className="text-xs text-gray-400 mt-1">
                {((progress.totalMinted / progress.totalSupply) * 100).toFixed(1)}% complete
              </div>
            </div>

            {/* Current Phase Progress */}
            {progress.currentPhase !== 'ended' && (
              <div className="mb-4">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-gray-300">{progress.currentPhase.toUpperCase()} Phase</span>
                  <span className="text-white font-medium">
                    {progress.phaseMinted}/{progress.phaseSupply}
                  </span>
                </div>
                <div className="w-full bg-gray-600 rounded-full h-2">
                  <div 
                    className={`h-2 rounded-full transition-all duration-300 ${
                      progress.currentPhase === 'gtd' ? 'bg-green-500' :
                      progress.currentPhase === 'fcfs' ? 'bg-blue-500' : 'bg-purple-500'
                    }`}
                    style={{ width: `${(progress.phaseMinted / progress.phaseSupply) * 100}%` }}
                  ></div>
                </div>
              </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-gray-400">Current Price</div>
                <div className="text-white font-medium">{formatSOL(progress.price)}</div>
              </div>
              <div>
                <div className="text-gray-400">Revenue</div>
                <div className="text-green-400 font-medium">{formatSOL(progress.revenue)}</div>
              </div>
              <div>
                <div className="text-gray-400">Mint Rate</div>
                <div className="text-white font-medium">{progress.mintRate.toFixed(1)}/min</div>
                <div className="text-xs text-gray-500">
                  {(progress.mintRate * 60).toFixed(0)}/hour
                </div>
              </div>
              <div>
                <div className="text-gray-400">ETA Complete</div>
                <div className="text-white font-medium">{progress.estimatedTimeToComplete}</div>
                <div className="text-xs text-gray-500">
                  {progress.currentPhase !== 'ended' ? 'Current phase' : 'N/A'}
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="mt-4 pt-4 border-t border-gray-600">
              <div className="flex space-x-2">
                <button
                  onClick={() => {
                    // Trigger manual refresh for this collection
                    const mintHistory = JSON.parse(localStorage.getItem(`vntg_mint_history_${progress.collection}`) || '[]');
                    mintHistory.push(Date.now());
                    localStorage.setItem(`vntg_mint_history_${progress.collection}`, JSON.stringify(mintHistory));
                    loadMintProgress();
                  }}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2 px-3 rounded text-sm font-medium"
                >
                  🔄 Refresh
                </button>
                <button
                  onClick={() => {
                    // Open collection details (could navigate to detailed view)
                    alert(`Collection Details:\n${progress.name}\nSupply: ${progress.totalSupply}\nMinted: ${progress.totalMinted}\nRevenue: ${formatSOL(progress.revenue)}`);
                  }}
                  className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-2 px-3 rounded text-sm font-medium"
                >
                  📋 Details
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Refresh Button */}
      <div className="text-center">
        <button
          onClick={loadMintProgress}
          className="bg-purple-600 hover:bg-purple-700 text-white py-3 px-6 rounded-lg font-medium"
        >
          🔄 Refresh All Data
        </button>
      </div>
    </div>
  );
};

export default LiveSupplyDashboard;