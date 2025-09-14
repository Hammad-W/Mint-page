// admin/components/AdminLayout.tsx - Unified Admin Dashboard with Timing Controls
import React, { useState, useEffect } from 'react';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { apiClient } from '../../services/apiClient';
import { EnhancedWhitelistManager } from './EnhancedWhitelistManager';
import PriceController from './PriceController';
import LiveSupplyDashboard from './LiveSupplyDashboard';
import EmergencyControls from './EmergencyControls';
import { PhaseManagementDashboard } from './PhaseManagementDashboard';

interface AdminLayoutProps {
  children?: React.ReactNode;
}

interface NavigationItem {
  id: string;
  name: string;
  icon: React.ReactNode;
  permission?: { action: string; resource: string };
}

interface Collection {
  id: string;
  name: string;
  is_paused: boolean;
  is_active: boolean;
  minted: number;
  supply: number;
  total_supply: number;
  price: number;
  base_price: number;
}

interface Phase {
  id: string;
  phase_type: string;
  collection_id: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
  collection?: {
    name: string;
  };
}

interface DashboardStats {
  totalCollections: number;
  totalMinted: number;
  totalSupply: number;
  totalRevenue: number;
  activeCollections: number;
  pausedCollections: number;
}


export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const { checkPermission } = useAdminAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  
  // Dashboard state
  const [collections, setCollections] = useState<Collection[]>([]);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalCollections: 0,
    totalMinted: 0,
    totalSupply: 0,
    totalRevenue: 0,
    activeCollections: 0,
    pausedCollections: 0
  });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Fetch dashboard data
  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      // Fetch collections
      const collectionsResponse = await apiClient.getCollections();
      if (collectionsResponse.success) {
        const collectionsData = collectionsResponse.data || [];
        setCollections(collectionsData);
        
        // Calculate stats
        const totalMinted = collectionsData.reduce((sum: number, col: Collection) => sum + (col.minted || 0), 0);
        const totalSupply = collectionsData.reduce((sum: number, col: Collection) => sum + (col.supply || col.total_supply || 0), 0);
        const totalRevenue = collectionsData.reduce((sum: number, col: Collection) => 
          sum + ((col.minted || 0) * (col.price || col.base_price || 0)), 0
        );
        const activeCollections = collectionsData.filter((col: Collection) => col.is_active && !col.is_paused).length;
        const pausedCollections = collectionsData.filter((col: Collection) => col.is_paused).length;
        
        setStats({
          totalCollections: collectionsData.length,
          totalMinted,
          totalSupply,
          totalRevenue,
          activeCollections,
          pausedCollections
        });
      }
      
      // Fetch phases
      const phasesResponse = await apiClient.getPhases();
      if (phasesResponse.success) {
        setPhases(phasesResponse.data || []);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };
  
  // Toggle collection pause
  const toggleCollectionPause = async (collectionId: string, currentStatus: boolean) => {
    setActionLoading(`pause-${collectionId}`);
    try {
      const response = await apiClient.pauseCollection(collectionId, !currentStatus);
      if (response.success) {
        showNotification(`Collection ${!currentStatus ? 'paused' : 'unpaused'}`, 'success');
        await fetchDashboardData();
        window.dispatchEvent(new CustomEvent('admin-phase-update'));
      }
    } catch (error) {
      showNotification('Failed to update collection', 'error');
    } finally {
      setActionLoading(null);
    }
  };
  
  // Extend phase
  const extendPhase = async (phaseId: string, minutes: number) => {
    setActionLoading(`extend-${phaseId}`);
    try {
      const response = await apiClient.extendPhase(phaseId, minutes);
      if (response.success) {
        showNotification(`Phase extended by ${minutes} minutes`, 'success');
        await fetchDashboardData();
        window.dispatchEvent(new CustomEvent('admin-phase-update'));
      }
    } catch (error) {
      showNotification('Failed to extend phase', 'error');
    } finally {
      setActionLoading(null);
    }
  };
  
  // Progress phase to next (GTD → FCFS → PUBLIC)
  const progressPhase = async (collection: string) => {
    if (!window.confirm(`Progress ${collection} to next phase?`)) return;
    
    setActionLoading(`progress-${collection}`);
    try {
      const response = await apiClient.progressPhase(collection);
      if (response.success) {
        showNotification(response.message || 'Phase progressed successfully', 'success');
        await fetchDashboardData();
        window.dispatchEvent(new CustomEvent('admin-phase-update'));
      } else {
        showNotification(response.error || 'Failed to progress phase', 'error');
      }
    } catch (error) {
      showNotification('Failed to progress phase', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  // Reset phase to GTD
  const resetPhase = async (collection: string) => {
    if (!window.confirm(`Reset ${collection} to GTD phase?`)) return;
    
    setActionLoading(`reset-${collection}`);
    try {
      const response = await apiClient.resetPhase(collection);
      if (response.success) {
        showNotification(response.message || 'Phase reset to GTD', 'success');
        await fetchDashboardData();
        window.dispatchEvent(new CustomEvent('admin-phase-update'));
      } else {
        showNotification(response.error || 'Failed to reset phase', 'error');
      }
    } catch (error) {
      showNotification('Failed to reset phase', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  // End phase (legacy - keeping for backward compatibility)
  const endPhase = async (phaseId: string) => {
    if (!window.confirm('End this phase immediately?')) return;
    
    setActionLoading(`end-${phaseId}`);
    try {
      const response = await apiClient.endPhaseNow(phaseId);
      if (response.success) {
        showNotification('Phase ended successfully', 'success');
        await fetchDashboardData();
        window.dispatchEvent(new CustomEvent('admin-phase-update'));
      }
    } catch (error) {
      showNotification('Failed to end phase', 'error');
    } finally {
      setActionLoading(null);
    }
  };
  
  // Show notification
  const showNotification = (message: string, type: 'success' | 'error') => {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 p-4 rounded-lg shadow-lg z-50 ${
      type === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
    }`;
    notification.innerHTML = `
      <div class="flex items-center space-x-2">
        <span>${type === 'success' ? '✅' : '❌'}</span>
        <span>${message}</span>
        <button onclick="this.parentElement.parentElement.remove()" class="ml-2 text-white hover:text-gray-200 font-bold">×</button>
      </div>
    `;
    
    document.body.appendChild(notification);
    setTimeout(() => {
      if (notification.parentElement) {
        notification.style.opacity = '0';
        setTimeout(() => {
          if (notification.parentElement) {
            document.body.removeChild(notification);
          }
        }, 300);
      }
    }, 5000);
  };
  
  // Load data on mount
  useEffect(() => {
    fetchDashboardData();
    // EMERGENCY FIX: Disabled 30-second polling to prevent database overload
    // const interval = setInterval(fetchDashboardData, 30000);
    
    const handlePhaseUpdate = () => fetchDashboardData();
    window.addEventListener('admin-phase-update', handlePhaseUpdate);
    
    return () => {
      // clearInterval(interval); // Commented out since interval is not defined
      window.removeEventListener('admin-phase-update', handlePhaseUpdate);
    };
  }, []);
  
  const renderDashboard = () => {
    if (loading) {
      return (
        <div className="p-6 flex items-center justify-center h-64">
          <div className="flex items-center space-x-3">
            <div className="animate-spin w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full"></div>
            <span className="text-white">Loading dashboard...</span>
          </div>
        </div>
      );
    }
    
    const now = new Date();
    const activePhases = phases.filter(phase => {
      const startTime = new Date(phase.start_time);
      const endTime = new Date(phase.end_time);
      return phase.is_active && now >= startTime && now <= endTime;
    });
    
    return (
      <div className="p-6 space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-white">VNTG Admin Dashboard</h1>
          <p className="text-gray-400">Manage NFT collections and phase timing</p>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-gray-400 text-sm mb-2">Total Revenue</h3>
            <p className="text-2xl font-bold text-green-400">{stats.totalRevenue.toFixed(2)} SOL</p>
          </div>
          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-gray-400 text-sm mb-2">Total Minted</h3>
            <p className="text-2xl font-bold text-blue-400">{stats.totalMinted.toLocaleString()}</p>
            <p className="text-gray-500 text-sm">of {stats.totalSupply.toLocaleString()}</p>
          </div>
          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-gray-400 text-sm mb-2">Active Collections</h3>
            <p className="text-2xl font-bold text-green-400">{stats.activeCollections}</p>
          </div>
          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-gray-400 text-sm mb-2">Paused Collections</h3>
            <p className="text-2xl font-bold text-red-400">{stats.pausedCollections}</p>
          </div>
        </div>
        
        {/* Collections Management - Simplified as requested */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-bold text-white mb-4">Collections Overview</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {collections.map((collection) => {
              const progress = (collection.supply || collection.total_supply) > 0 
                ? (collection.minted / (collection.supply || collection.total_supply)) * 100 
                : 0;
              const revenue = (collection.minted || 0) * (collection.price || collection.base_price || 0);
              
              return (
                <div key={collection.id} className="bg-gray-700 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-white font-semibold">{collection.name}</h3>
                    <span className={`w-3 h-3 rounded-full ${
                      collection.is_paused ? 'bg-red-500' : 'bg-green-500'
                    }`}></span>
                  </div>
                  
                  {/* NFT Progress - As requested: minted/total format */}
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-400">NFTs</span>
                        <span className="text-white font-bold">
                          {collection.minted || 0}/{collection.supply || collection.total_supply || 0}
                        </span>
                      </div>
                      <div className="w-full bg-gray-600 rounded-full h-2">
                        <div 
                          className="bg-blue-500 h-2 rounded-full transition-all" 
                          style={{ width: `${Math.min(progress, 100)}%` }}
                        ></div>
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {progress.toFixed(1)}% complete
                      </div>
                    </div>
                    
                    <div className="text-xs text-gray-400">
                      Revenue: <span className="text-green-400 font-medium">{revenue.toFixed(2)} SOL</span>
                    </div>
                    
                    {/* Phase Control Buttons - PRODUCTION FIX */}
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => progressPhase(collection.id)}
                          disabled={actionLoading === `progress-${collection.id}`}
                          className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-500 text-white px-2 py-1 rounded text-xs font-medium"
                          title="Progress to next phase (GTD→FCFS→PUBLIC)"
                        >
                          {actionLoading === `progress-${collection.id}` ? '...' : '▶️ Next Phase'}
                        </button>
                        
                        <button
                          onClick={() => resetPhase(collection.id)}
                          disabled={actionLoading === `reset-${collection.id}`}
                          className="bg-green-600 hover:bg-green-700 disabled:bg-gray-500 text-white px-2 py-1 rounded text-xs font-medium"
                          title="Reset to GTD phase"
                        >
                          {actionLoading === `reset-${collection.id}` ? '...' : '🔄 Reset GTD'}
                        </button>
                      </div>
                      
                      {/* Pause/Resume Button */}
                      <button
                        onClick={() => toggleCollectionPause(collection.id, collection.is_paused)}
                        disabled={actionLoading === `pause-${collection.id}`}
                        className={`w-full px-3 py-1 rounded text-xs font-medium transition-colors ${
                          collection.is_paused
                            ? 'bg-orange-600 hover:bg-orange-700 text-white'
                            : 'bg-red-600 hover:bg-red-600 text-white'
                        } disabled:opacity-50`}
                      >
                        {actionLoading === `pause-${collection.id}` ? 'Loading...' : 
                         collection.is_paused ? '▶️ Resume' : '⏸️ Pause'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        
        {/* Phase Management - Admin Controls for Extend/Stop */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-bold text-white mb-4">Manage Phases/Tiers (GTD, FCFS, Public)</h2>
          
          {activePhases.length > 0 ? (
            <div className="space-y-4">
              <div className="text-gray-400 text-sm mb-4">
                Currently running phases across all collections:
              </div>
              {activePhases.map((phase) => {
                const collection = collections.find(c => c.id === phase.collection_id);
                
                return (
                  <div key={phase.id} className="bg-gray-700 rounded-lg p-4 border border-green-500">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h3 className="text-white font-semibold">
                          {phase.phase_type} Phase - {collection?.name || phase.collection?.name}
                        </h3>
                        <div className="mt-2">
                          <span className="font-mono font-bold text-green-400">
                            ⏰ Ends: {new Date(phase.end_time).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <span className="px-3 py-1 bg-green-500 text-white text-xs rounded-full font-medium">
                        🟢 ACTIVE
                      </span>
                    </div>
                    
                    <div className="text-sm text-gray-300 mb-3">
                      Collection: <span className="text-white">{collection?.name || phase.collection?.name}</span> | 
                      Started: {new Date(phase.start_time).toLocaleString()} | 
                      Ends: {new Date(phase.end_time).toLocaleString()}
                    </div>
                    
                    {/* Admin Controls - As requested */}
                    <div className="space-y-2">
                      <div className="text-sm text-gray-400 mb-2">Admin Controls:</div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => extendPhase(phase.id, 30)}
                          disabled={actionLoading === `extend-${phase.id}`}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 text-xs rounded disabled:opacity-50"
                          title="Extend phase duration by 30 minutes"
                        >
                          {actionLoading === `extend-${phase.id}` ? '...' : '+30min'}
                        </button>
                        <button
                          onClick={() => extendPhase(phase.id, 60)}
                          disabled={actionLoading === `extend-${phase.id}`}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 text-xs rounded disabled:opacity-50"
                          title="Extend phase duration by 1 hour"
                        >
                          {actionLoading === `extend-${phase.id}` ? '...' : '+1hr'}
                        </button>
                        <button
                          onClick={() => extendPhase(phase.id, 360)}
                          disabled={actionLoading === `extend-${phase.id}`}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 text-xs rounded disabled:opacity-50"
                          title="Extend phase duration by 6 hours"
                        >
                          {actionLoading === `extend-${phase.id}` ? '...' : '+6hr'}
                        </button>
                        <button
                          onClick={() => extendPhase(phase.id, 1440)}
                          disabled={actionLoading === `extend-${phase.id}`}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 text-xs rounded disabled:opacity-50"
                          title="Extend phase duration by 1 day"
                        >
                          {actionLoading === `extend-${phase.id}` ? '...' : '+1day'}
                        </button>
                        <button
                          onClick={() => endPhase(phase.id)}
                          disabled={actionLoading === `end-${phase.id}`}
                          className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 text-xs rounded disabled:opacity-50 ml-2"
                          title="End this phase immediately"
                        >
                          {actionLoading === `end-${phase.id}` ? '...' : 'End Now'}
                        </button>
                      </div>
                      <div className="text-xs text-gray-500 mt-2">
                        💡 Extend timing affects user minting duration. End phase stops minting immediately.
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-gray-400 text-center py-8 bg-gray-700 rounded-lg">
              <div className="text-lg mb-2">📅 No Active Phases</div>
              <div className="text-sm">No phases are currently running across all collections.</div>
              <div className="text-xs text-gray-500 mt-2">
                When phases are active, you'll see real-time countdown and admin controls here.
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };
  
  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return renderDashboard();
      case 'phases':
        return <PhaseManagementDashboard />;
      case 'whitelist':
        return <EnhancedWhitelistManager />;
      case 'price-supply':
        return (
          <div className="p-6 space-y-8">
            <div>
              <h1 className="text-3xl font-bold text-white">Price & Supply Management</h1>
              <p className="text-gray-400 mt-1">Real-time pricing control and live supply monitoring</p>
            </div>
            <div className="bg-gray-800 rounded-lg p-6">
              <PriceController />
            </div>
            <div className="bg-gray-800 rounded-lg p-6">
              <LiveSupplyDashboard />
            </div>
            <div className="bg-gray-800 rounded-lg p-6">
              <EmergencyControls />
            </div>
          </div>
        );
      default:
        return renderDashboard();
    }
  };

  const navigationItems: NavigationItem[] = [
    {
      id: 'dashboard',
      name: 'Dashboard',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5a2 2 0 012-2h4a2 2 0 012 2v6a2 2 0 01-2 2H10a2 2 0 01-2-2V5z" />
        </svg>
      )
    },
    {
      id: 'phases',
      name: 'Phase Management',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
    {
      id: 'whitelist',
      name: 'Whitelist',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      ),
      permission: { action: 'view', resource: 'whitelist' }
    },
    {
      id: 'price-supply',
      name: 'Price & Supply',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
      permission: { action: 'manage', resource: 'pricing' }
    }
  ];

  // Filter navigation items based on permissions
  const visibleNavItems = navigationItems.filter(item => {
    if (!item.permission) return true;
    const hasPermission = checkPermission(item.permission.action, item.permission.resource);
    console.log(`Permission check for ${item.name}: ${hasPermission} (${item.permission.action} on ${item.permission.resource})`);
    return hasPermission;
  });

  return (
    <div className="flex h-screen bg-gray-900">
      {/* Sidebar */}
      <div className={`bg-gray-800 border-r border-gray-700 transition-all duration-300 flex flex-col ${
        sidebarCollapsed ? 'w-16' : 'w-64'
      }`}>
        {/* Sidebar Header */}
        <div className="p-4 border-b border-gray-700">
          <div className="flex items-center justify-between">
            {!sidebarCollapsed && (
              <div>
                <h1 className="text-white font-bold text-lg">VNTG Admin</h1>
                <p className="text-gray-400 text-sm">Management Panel</p>
              </div>
            )}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-300 hover:text-white transition-colors"
            >
              <svg 
                className={`w-4 h-4 transform transition-transform ${
                  sidebarCollapsed ? 'rotate-180' : ''
                }`} 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          </div>
        </div>

        {/* Admin Info */}
        {!sidebarCollapsed && (
          <div className="p-4 border-b border-gray-700">
            <div className="flex items-center space-x-3">
              <div className="bg-purple-600 rounded-full w-10 h-10 flex items-center justify-center">
                <span className="text-white font-bold text-sm">A</span>
              </div>
              <div>
                <p className="text-white text-sm font-medium">Admin</p>
                <p className="text-gray-400 text-xs">Full Access</p>
              </div>
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 p-2">
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center px-3 py-3 mb-1 rounded-lg transition-colors ${
                  isActive 
                    ? 'bg-purple-600 text-white' 
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                }`}
                title={sidebarCollapsed ? item.name : ''}
              >
                <span className={`${sidebarCollapsed ? 'mx-auto' : 'mr-3'}`}>
                  {item.icon}
                </span>
                {!sidebarCollapsed && (
                  <span className="font-medium">{item.name}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Emergency Button - Fixed positioning */}
        <div className="mt-auto p-4">
          <button
            onClick={() => {
              const isEmergencyPaused = localStorage.getItem('vntg_emergency_paused') === 'true';
              localStorage.setItem('vntg_emergency_paused', (!isEmergencyPaused).toString());
              window.dispatchEvent(new CustomEvent('admin-emergency-toggle'));
            }}
            className={`w-full py-3 px-4 rounded-lg font-semibold transition-colors ${
              localStorage.getItem('vntg_emergency_paused') === 'true'
                ? 'bg-green-600 hover:bg-green-700 text-white'
                : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
            title={sidebarCollapsed ? 'Emergency Control' : ''}
          >
            {sidebarCollapsed ? (
              <svg className="w-5 h-5 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            ) : (
              localStorage.getItem('vntg_emergency_paused') === 'true'
                ? '▶ Resume Platform'
                : '⏸ Emergency Pause'
            )}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Navigation Bar */}
        <div className="bg-gray-800 border-b border-gray-700 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-white">
                {visibleNavItems.find(item => item.id === activeTab)?.name || 'Dashboard'}
              </h2>
              <div className="flex items-center space-x-4 mt-1">
                <span className="text-gray-400 text-sm">
                  {new Date().toLocaleString()}
                </span>
                <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  Operational
                </span>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="flex items-center space-x-6">
              <div className="text-center">
                <p className="text-gray-400 text-xs">Active Collections</p>
                <p className="text-white font-semibold">
                  {stats.activeCollections}/{stats.totalCollections}
                </p>
              </div>
              <div className="text-center">
                <p className="text-gray-400 text-xs">Total Revenue</p>
                <p className="text-green-400 font-semibold">
                  {stats.totalRevenue.toFixed(2)} SOL
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto">
          <div className="w-full h-full">
            {children || renderContent()}
          </div>
        </div>
      </div>
    </div>
  );
};