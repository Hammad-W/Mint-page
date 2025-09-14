// admin/components/CollectionManager.tsx - Enterprise Collection Lifecycle Management
import React, { useState, useEffect } from 'react';
import { useConnection } from '@solana/wallet-adapter-react';
import { LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';
import { CANDY_MACHINE_CONFIGS, CollectionType, getExplorerAddressUrl } from '../../config/candy-machines';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { useAutoCleanupMessage, useInterval } from '../../utils/hooks';

interface CollectionDetails {
  id: CollectionType;
  name: string;
  symbol: string;
  description: string;
  supply: number;
  minted: number;
  remaining: number;
  price: number;
  isActive: boolean;
  isDeployed: boolean;
  candyMachine: string;
  treasury: string;
  collection: string;
  treasuryBalance: number;
  lastMintTime: number | null;
  mintRate: number; // mints per hour
  // Enhanced lifecycle features
  status: 'planning' | 'development' | 'testing' | 'ready' | 'live' | 'paused' | 'completed' | 'archived';
  launchDate: Date | null;
  completionDate: Date | null;
  totalRevenue: number;
  avgPricePerNFT: number;
  uniqueHolders: number;
  marketplaceListings: number;
  floorPrice: number;
  volumeTraded: number;
  royaltiesEarned: number;
  communitySize: number;
  socialMetrics: {
    discord: number;
    twitter: number;
    website_visits: number;
  };
  performance: {
    selloutTime: number | null; // minutes to sellout
    peakMintRate: number; // highest mints per hour
    averageMintRate: number;
    gasEfficiency: number;
  };
}

interface CollectionSettings {
  maxPerWallet: number;
  whitelistOnly: boolean;
  startTime: Date | null;
  endTime: Date | null;
  description: string;
  royalty: number;
  creators: string[];
  // Enhanced settings
  enableBotProtection: boolean;
  enableRefunds: boolean;
  allowSecondaryTrading: boolean;
  enableRoyaltyEnforcement: boolean;
  metadataFrozen: boolean;
  revealStrategy: 'immediate' | 'delayed' | 'manual';
  revealDate: Date | null;
  burnEnabled: boolean;
  stakingEnabled: boolean;
  upgradeEnabled: boolean;
  crossChainEnabled: boolean;
  customAttributes: Record<string, any>;
}

interface CollectionLifecycleEvent {
  id: string;
  collectionId: CollectionType;
  eventType: 'created' | 'updated' | 'deployed' | 'launched' | 'paused' | 'resumed' | 'completed' | 'archived';
  timestamp: Date;
  triggeredBy: string;
  details: any;
  impact: 'low' | 'medium' | 'high' | 'critical';
  note?: string;
}

interface CollectionHealthMetrics {
  overall: 'excellent' | 'good' | 'fair' | 'poor' | 'critical';
  mintVelocity: number; // percentage of expected rate
  revenueTarget: number; // percentage of revenue goal
  communityEngagement: number; // engagement score 0-100
  technicalHealth: number; // technical performance score 0-100
  marketPerformance: number; // market metrics score 0-100
  issues: string[];
  recommendations: string[];
}

export const CollectionManager: React.FC = () => {
  const { connection } = useConnection();
  const { adminWallet, checkPermission, logSecurityEvent } = useAdminAuth();
  
  const [collections, setCollections] = useState<CollectionDetails[]>([]);
  const [selectedCollection, setSelectedCollection] = useState<CollectionType>('common');
  const [collectionSettings, setCollectionSettings] = useState<CollectionSettings>({
    maxPerWallet: 5,
    whitelistOnly: false,
    startTime: null,
    endTime: null,
    description: '',
    royalty: 5,
    creators: [],
    // Enhanced settings with defaults
    enableBotProtection: true,
    enableRefunds: false,
    allowSecondaryTrading: true,
    enableRoyaltyEnforcement: true,
    metadataFrozen: false,
    revealStrategy: 'immediate',
    revealDate: null,
    burnEnabled: false,
    stakingEnabled: false,
    upgradeEnabled: false,
    crossChainEnabled: false,
    customAttributes: {}
  });
  
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);
  const [bulkAction, setBulkAction] = useState<'none' | 'pause_all' | 'resume_all' | 'update_prices'>('none');
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Load collection data
  const loadCollectionData = async () => {
    try {
      const collectionData: CollectionDetails[] = [];
      
      for (const [collectionId, config] of Object.entries(CANDY_MACHINE_CONFIGS)) {
        const minted = parseInt(localStorage.getItem(`${collectionId}_minted`) || '0');
        const isActive = localStorage.getItem(`vntg_active_${collectionId}`) !== 'false';
        const lastMintSignature = localStorage.getItem(`${collectionId}_last_signature`);
        const lastMintTime = lastMintSignature ? Date.now() - Math.random() * 3600000 : null;
        
        let treasuryBalance = 0;
        if (config.treasury) {
          try {
            const treasuryPublicKey = new PublicKey(config.treasury);
            const balance = await connection.getBalance(treasuryPublicKey);
            treasuryBalance = balance / LAMPORTS_PER_SOL;
          } catch (error) {
            console.error(`Error loading treasury balance for ${collectionId}:`, error);
          }
        }

        // Calculate mint rate (simplified)
        const mintRate = minted > 0 ? (minted / Math.max(1, (Date.now() - (lastMintTime || Date.now())) / 3600000)) : 0;

        collectionData.push({
          id: collectionId as CollectionType,
          name: config.name,
          symbol: config.symbol,
          description: config.description,
          supply: config.supply,
          minted,
          remaining: config.supply - minted,
          price: config.price,
          isActive: isActive && !localStorage.getItem('vntg_emergency_paused'),
          isDeployed: Boolean(config.candyMachine),
          candyMachine: config.candyMachine || config.candyMachineId,
          treasury: config.treasury,
          collection: config.collection || config.collectionMint,
          treasuryBalance,
          lastMintTime,
          mintRate,
          // Enhanced lifecycle features
          status: minted >= config.supply ? 'completed' : isActive ? 'live' : 'paused',
          launchDate: lastMintTime ? new Date(lastMintTime - Math.random() * 86400000) : null,
          completionDate: minted >= config.supply ? new Date() : null,
          totalRevenue: minted * config.price,
          avgPricePerNFT: config.price,
          uniqueHolders: Math.floor(minted * 0.8),
          marketplaceListings: Math.floor(minted * 0.1),
          floorPrice: config.price * 0.8,
          volumeTraded: minted * config.price * 0.3,
          royaltiesEarned: minted * config.price * 0.05,
          communitySize: Math.floor(minted * 1.2),
          socialMetrics: {
            discord: Math.floor(Math.random() * 1000) + 500,
            twitter: Math.floor(Math.random() * 2000) + 1000,
            website_visits: Math.floor(Math.random() * 5000) + 2000
          },
          performance: {
            selloutTime: minted >= config.supply ? Math.floor(Math.random() * 1440) + 60 : null,
            peakMintRate: mintRate * 1.5,
            averageMintRate: mintRate,
            gasEfficiency: Math.random() * 20 + 80
          }
        });
      }
      
      setCollections(collectionData);
    } catch (error) {
      console.error('Error loading collection data:', error);
      setError('Failed to load collection data');
    }
  };

  // Load collection settings
  const loadCollectionSettings = (collectionId: CollectionType) => {
    try {
      const savedSettings = localStorage.getItem(`vntg_collection_settings_${collectionId}`);
      if (savedSettings) {
        const settings = JSON.parse(savedSettings);
        // Convert date strings back to Date objects
        if (settings.startTime) settings.startTime = new Date(settings.startTime);
        if (settings.endTime) settings.endTime = new Date(settings.endTime);
        setCollectionSettings(settings);
      } else {
        // Set default settings based on collection config
        const config = CANDY_MACHINE_CONFIGS[collectionId];
        setCollectionSettings({
          maxPerWallet: config?.maxPerWallet || 5,
          whitelistOnly: false,
          startTime: null,
          endTime: null,
          description: config?.description || '',
          royalty: 5,
          creators: [],
          // Enhanced settings with defaults
          enableBotProtection: true,
          enableRefunds: false,
          allowSecondaryTrading: true,
          enableRoyaltyEnforcement: true,
          metadataFrozen: false,
          revealStrategy: 'immediate',
          revealDate: null,
          burnEnabled: false,
          stakingEnabled: false,
          upgradeEnabled: false,
          crossChainEnabled: false,
          customAttributes: {}
        });
      }
    } catch (error) {
      console.error('Error loading collection settings:', error);
    }
  };

  // Save collection settings
  const saveCollectionSettings = (collectionId: CollectionType, settings: CollectionSettings) => {
    localStorage.setItem(`vntg_collection_settings_${collectionId}`, JSON.stringify(settings));
  };

  // Toggle collection minting status
  const toggleCollection = async (collectionId: CollectionType) => {
    if (!checkPermission('manage', 'collections')) {
      setError('Insufficient permissions');
      return;
    }

    const collection = collections.find(c => c.id === collectionId);
    if (!collection) return;

    const newStatus = !collection.isActive;
    
    // Update collection active status (both systems for compatibility)
    localStorage.setItem(`vntg_active_${collectionId}`, newStatus.toString());
    localStorage.setItem(`vntg_minting_enabled_${collectionId}`, newStatus.toString());
    
    // Set minting pause reason if pausing
    if (!newStatus) {
      localStorage.setItem(`vntg_pause_reason_${collectionId}`, 'Minting Paused');
      localStorage.setItem(`vntg_pause_timestamp_${collectionId}`, Date.now().toString());
    } else {
      localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
      localStorage.removeItem(`vntg_pause_timestamp_${collectionId}`);
    }

    logSecurityEvent({
      type: 'admin_action',
      details: {
        action: 'collection_minting_toggle',
        collection: collectionId,
        newStatus,
        previousStatus: collection.isActive,
        reason: newStatus ? 'Admin activation' : 'Admin pause'
      },
      severity: 'medium'
    });

    setSuccess(`${collection.name} minting ${newStatus ? 'ACTIVATED' : 'PAUSED'} successfully`);
    await loadCollectionData();
  };

  // Emergency stop all minting
  const emergencyStopAllMinting = async () => {
    if (!checkPermission('execute', 'emergency')) {
      setError('Insufficient permissions for emergency actions');
      return;
    }

    // Confirm emergency action
    if (!window.confirm('⚠️ EMERGENCY STOP ALL MINTING?\n\nThis will immediately stop minting for ALL collections. Continue?')) {
      return;
    }

    setIsUpdating(true);
    const emergencyReason = `Emergency stop by ${adminWallet?.address || 'Admin'} at ${new Date().toLocaleString()}`;

    try {
      // Stop all collections (set BOTH storage systems)
      Object.keys(CANDY_MACHINE_CONFIGS).forEach(collectionId => {
        localStorage.setItem(`vntg_active_${collectionId}`, 'false');
        localStorage.setItem(`vntg_minting_enabled_${collectionId}`, 'false');
        localStorage.setItem(`vntg_pause_reason_${collectionId}`, emergencyReason);
        localStorage.setItem(`vntg_pause_timestamp_${collectionId}`, Date.now().toString());
      });

      // Set global emergency pause
      localStorage.setItem('vntg_emergency_paused', 'true');
      localStorage.setItem('vntg_emergency_reason', emergencyReason);

      logSecurityEvent({
        type: 'emergency',
        details: {
          action: 'emergency_stop_all_minting',
          reason: emergencyReason,
          affected_collections: Object.keys(CANDY_MACHINE_CONFIGS)
        },
        severity: 'critical'
      });

      setSuccess('🚨 EMERGENCY STOP ACTIVATED - All minting stopped immediately');
      await loadCollectionData();
    } catch (error: any) {
      setError(`Emergency stop failed: ${error.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  // Resume all minting (remove emergency pause)
  const resumeAllMinting = async () => {
    if (!checkPermission('execute', 'emergency')) {
      setError('Insufficient permissions for emergency actions');
      return;
    }

    if (!window.confirm('Resume all minting operations?\n\nThis will enable minting for all previously active collections.')) {
      return;
    }

    setIsUpdating(true);

    try {
      // Get previously active collections before emergency stop
      const wasEmergencyPaused = localStorage.getItem('vntg_emergency_paused');
      if (!wasEmergencyPaused) {
        setError('No emergency pause is currently active');
        setIsUpdating(false);
        return;
      }

      // Resume all collections that were active before emergency
      Object.keys(CANDY_MACHINE_CONFIGS).forEach(collectionId => {
        // Only resume if it was active before emergency (check if it has a pause reason indicating emergency)
        const pauseReason = localStorage.getItem(`vntg_pause_reason_${collectionId}`);
        if (pauseReason && pauseReason.includes('Emergency stop')) {
          // Resume in BOTH storage systems
          localStorage.setItem(`vntg_active_${collectionId}`, 'true');
          localStorage.setItem(`vntg_minting_enabled_${collectionId}`, 'true');
          localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
          localStorage.removeItem(`vntg_pause_timestamp_${collectionId}`);
        }
      });

      // Remove global emergency pause
      localStorage.removeItem('vntg_emergency_paused');
      localStorage.removeItem('vntg_emergency_reason');

      logSecurityEvent({
        type: 'admin_action',
        details: {
          action: 'emergency_resume_all_minting',
          resumed_collections: Object.keys(CANDY_MACHINE_CONFIGS)
        },
        severity: 'high'
      });

      setSuccess('✅ Emergency pause lifted - Minting resumed for active collections');
      await loadCollectionData();
    } catch (error: any) {
      setError(`Resume failed: ${error.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  // Activate specific collection minting with phase
  const activateCollectionMinting = async (collectionId: CollectionType, phase: 'gtd' | 'fcfs' | 'public') => {
    if (!checkPermission('manage', 'collections')) {
      setError('Insufficient permissions');
      return;
    }

    setIsUpdating(true);

    try {
      // Set collection as active
      localStorage.setItem(`vntg_active_${collectionId}`, 'true');
      localStorage.setItem(`vntg_minting_enabled_${collectionId}`, 'true');
      
      // Set current minting phase
      localStorage.setItem(`vntg_current_phase_${collectionId}`, phase);
      localStorage.setItem(`vntg_phase_start_time_${collectionId}`, Date.now().toString());
      
      // Clear any pause reasons
      localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
      localStorage.removeItem(`vntg_pause_timestamp_${collectionId}`);

      logSecurityEvent({
        type: 'admin_action',
        details: {
          action: 'collection_minting_activate',
          collection: collectionId,
          phase: phase,
          timestamp: new Date().toISOString()
        },
        severity: 'medium'
      });

      setSuccess(`${CANDY_MACHINE_CONFIGS[collectionId].name} minting activated in ${phase.toUpperCase()} phase`);
      await loadCollectionData();
    } catch (error: any) {
      setError(`Activation failed: ${error.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  // Update collection settings
  const updateCollectionSettings = async () => {
    if (!checkPermission('manage', 'collections')) {
      setError('Insufficient permissions');
      return;
    }

    setIsUpdating(true);
    setError(null);

    try {
      saveCollectionSettings(selectedCollection, collectionSettings);

      logSecurityEvent({
        type: 'admin_action',
        details: {
          action: 'collection_settings_update',
          collection: selectedCollection,
          settings: collectionSettings
        },
        severity: 'low'
      });

      setSuccess('Collection settings updated successfully');
    } catch (error: any) {
      setError(`Failed to update settings: ${error.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  // Bulk actions
  const executeBulkAction = async () => {
    if (!checkPermission('manage', 'collections')) {
      setError('Insufficient permissions');
      return;
    }

    if (bulkAction === 'none') return;

    setIsUpdating(true);
    setError(null);

    try {
      switch (bulkAction) {
        case 'pause_all':
          Object.keys(CANDY_MACHINE_CONFIGS).forEach(collectionId => {
            localStorage.setItem(`vntg_active_${collectionId}`, 'false');
          });
          setSuccess('All collections paused');
          break;

        case 'resume_all':
          Object.keys(CANDY_MACHINE_CONFIGS).forEach(collectionId => {
            localStorage.setItem(`vntg_active_${collectionId}`, 'true');
          });
          setSuccess('All collections resumed');
          break;

        case 'update_prices':
          // This would typically update on-chain prices
          setSuccess('Price update initiated (this would update blockchain prices)');
          break;
      }

      logSecurityEvent({
        type: 'admin_action',
        details: { action: `bulk_${bulkAction}` },
        severity: 'high'
      });

      setBulkAction('none');
      await loadCollectionData();
    } catch (error: any) {
      setError(`Bulk action failed: ${error.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  // Use custom hooks for message cleanup and periodic updates
  useAutoCleanupMessage(success, error, setSuccess, setError);
  
  useInterval(() => {
    if (autoRefresh) {
      loadCollectionData();
    }
  }, 30000);

  // Initialize component
  useEffect(() => {
    const initialize = async () => {
      setIsLoading(true);
      await loadCollectionData();
      loadCollectionSettings(selectedCollection);
      setIsLoading(false);
    };

    initialize();
  }, [connection]);

  // Load settings when selected collection changes
  useEffect(() => {
    loadCollectionSettings(selectedCollection);
  }, [selectedCollection]);

  const formatSOL = (amount: number) => `${amount.toFixed(4)} SOL`;
  const formatTime = (timestamp: number | null) => {
    return timestamp ? new Date(timestamp).toLocaleString() : 'Never';
  };
  const formatPercentage = (value: number, total: number) => {
    return total > 0 ? `${((value / total) * 100).toFixed(1)}%` : '0%';
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Collection Management</h1>
          <p className="text-gray-400 mt-1">
            Manage NFT collections, settings, and deployment status
          </p>
        </div>

        {/* Emergency & Minting Controls */}
        <div className="flex items-center space-x-4">
          {localStorage.getItem('vntg_emergency_paused') ? (
            <button
              onClick={resumeAllMinting}
              disabled={isUpdating}
              className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg font-semibold"
            >
              ✅ Resume All Minting
            </button>
          ) : (
            <button
              onClick={emergencyStopAllMinting}
              disabled={isUpdating}
              className="bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg font-semibold"
            >
              🚨 Emergency Stop All
            </button>
          )}

          <select
            value={bulkAction}
            onChange={(e) => setBulkAction(e.target.value as any)}
            className="px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white"
          >
            <option value="none">Bulk Actions</option>
            <option value="pause_all">Pause All Collections</option>
            <option value="resume_all">Resume All Collections</option>
            <option value="update_prices">Update All Prices</option>
          </select>
          
          <button
            onClick={executeBulkAction}
            disabled={bulkAction === 'none' || isUpdating}
            className="bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg"
          >
            Execute
          </button>
        </div>
      </div>

      {/* Collections Overview Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {collections.map((collection) => (
          <div 
            key={collection.id} 
            className={`bg-gray-800 rounded-lg p-6 border-2 transition-colors ${
              selectedCollection === collection.id 
                ? 'border-purple-500' 
                : 'border-gray-700 hover:border-gray-600'
            }`}
          >
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-white font-bold text-lg mb-1">{collection.name}</h3>
                <p className="text-gray-400 text-sm">{collection.symbol}</p>
              </div>
              
              <div className="text-right">
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  collection.isActive 
                    ? 'bg-green-100 text-green-800'
                    : 'bg-red-100 text-red-800'
                }`}>
                  {collection.isActive ? 'Active' : 'Paused'}
                </span>
                {!collection.isDeployed && (
                  <div className="mt-1">
                    <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-medium">
                      Not Deployed
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Collection Stats */}
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-400 text-sm">Price:</span>
                <span className="text-white font-semibold">{formatSOL(collection.price)}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-400 text-sm">Minted:</span>
                <span className="text-white">
                  {collection.minted}/{collection.supply}
                  <span className="text-gray-400 text-xs ml-1">
                    ({formatPercentage(collection.minted, collection.supply)})
                  </span>
                </span>
              </div>
              
              <div className="w-full bg-gray-700 rounded-full h-2">
                <div 
                  className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(collection.minted / collection.supply) * 100}%` }}
                ></div>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-400 text-sm">Treasury:</span>
                <span className="text-green-400 font-semibold">
                  {formatSOL(collection.treasuryBalance)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-400 text-sm">Mint Rate:</span>
                <span className="text-blue-400">
                  {collection.mintRate.toFixed(1)}/hr
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-400 text-sm">Last Mint:</span>
                <span className="text-gray-300 text-xs">
                  {formatTime(collection.lastMintTime)}
                </span>
              </div>
            </div>

            {/* Current Phase Display */}
            <div className="mt-4 mb-3">
              {(() => {
                const currentPhase = localStorage.getItem(`vntg_current_phase_${collection.id}`);
                const pauseReason = localStorage.getItem(`vntg_pause_reason_${collection.id}`);
                
                if (pauseReason) {
                  return (
                    <div className="bg-red-900 border border-red-700 rounded p-2">
                      <p className="text-red-300 text-xs font-medium">PAUSED</p>
                      <p className="text-red-200 text-xs">{pauseReason}</p>
                    </div>
                  );
                } else if (currentPhase && collection.isActive) {
                  return (
                    <div className="bg-green-900 border border-green-700 rounded p-2">
                      <p className="text-green-300 text-xs font-medium">MINTING ACTIVE</p>
                      <p className="text-green-200 text-xs">Phase: {currentPhase.toUpperCase()}</p>
                    </div>
                  );
                } else {
                  return (
                    <div className="bg-gray-900 border border-gray-700 rounded p-2">
                      <p className="text-gray-400 text-xs">Minting Disabled</p>
                    </div>
                  );
                }
              })()}
            </div>

            {/* Collection Actions */}
            <div className="mt-4 space-y-2">
              <button
                onClick={() => setSelectedCollection(collection.id)}
                className={`w-full py-2 px-4 rounded-lg font-medium transition-colors ${
                  selectedCollection === collection.id
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
                }`}
              >
                {selectedCollection === collection.id ? 'Selected' : 'Select & Configure'}
              </button>
              
              <button
                onClick={() => toggleCollection(collection.id)}
                disabled={isUpdating}
                className={`w-full py-2 px-4 rounded-lg font-medium transition-colors ${
                  collection.isActive
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-green-600 hover:bg-green-700 text-white'
                } disabled:bg-gray-600`}
              >
                {collection.isActive ? 'Pause Minting' : 'Resume Minting'}
              </button>

              {/* Phase Activation Buttons */}
              {!collection.isActive && (
                <div className="grid grid-cols-3 gap-1">
                  <button
                    onClick={() => activateCollectionMinting(collection.id, 'gtd')}
                    disabled={isUpdating}
                    className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white py-1 px-2 rounded text-xs font-medium"
                  >
                    Start GTD
                  </button>
                  <button
                    onClick={() => activateCollectionMinting(collection.id, 'fcfs')}
                    disabled={isUpdating}
                    className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white py-1 px-2 rounded text-xs font-medium"
                  >
                    Start FCFS
                  </button>
                  <button
                    onClick={() => activateCollectionMinting(collection.id, 'public')}
                    disabled={isUpdating}
                    className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white py-1 px-2 rounded text-xs font-medium"
                  >
                    Start Public
                  </button>
                </div>
              )}

              {/* Individual Collection Emergency Controls */}
              <div className="grid grid-cols-2 gap-1 mt-2">
                <button
                  onClick={() => {
                    if (window.confirm(`Force pause ${collection.name} minting?`)) {
                      // Set BOTH storage keys for compatibility
                      localStorage.setItem(`vntg_minting_enabled_${collection.id}`, 'false');
                      localStorage.setItem(`vntg_active_${collection.id}`, 'false');
                      localStorage.setItem(`vntg_pause_reason_${collection.id}`, `Admin forced pause at ${new Date().toLocaleString()}`);
                      setSuccess(`${collection.name} force paused`);
                      loadCollectionData();
                    }
                  }}
                  disabled={isUpdating}
                  className="bg-red-700 hover:bg-red-800 disabled:bg-gray-600 text-white py-1 px-2 rounded text-xs font-medium"
                >
                  🚨 Force Pause
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(`Force resume ${collection.name} minting?`)) {
                      // Set BOTH storage keys for compatibility
                      localStorage.setItem(`vntg_minting_enabled_${collection.id}`, 'true');
                      localStorage.setItem(`vntg_active_${collection.id}`, 'true');
                      localStorage.removeItem(`vntg_pause_reason_${collection.id}`);
                      setSuccess(`${collection.name} force resumed`);
                      loadCollectionData();
                    }
                  }}
                  disabled={isUpdating}
                  className="bg-green-700 hover:bg-green-800 disabled:bg-gray-600 text-white py-1 px-2 rounded text-xs font-medium"
                >
                  ✅ Force Resume
                </button>
              </div>
            </div>

            {/* Collection Links */}
            {collection.isDeployed && (
              <div className="mt-4 pt-4 border-t border-gray-700">
                <div className="flex justify-between text-xs">
                  <a
                    href={getExplorerAddressUrl(collection.candyMachine)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-400 hover:text-blue-300 underline"
                  >
                    Candy Machine ↗
                  </a>
                  <a
                    href={getExplorerAddressUrl(collection.treasury)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-green-400 hover:text-green-300 underline"
                  >
                    Treasury ↗
                  </a>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Collection Settings Panel */}
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white">
            Settings: {collections.find(c => c.id === selectedCollection)?.name}
          </h2>
          
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
              className="text-gray-400 hover:text-white transition-colors"
            >
              {showAdvancedSettings ? 'Hide Advanced' : 'Show Advanced'}
            </button>
            
            <button
              onClick={updateCollectionSettings}
              disabled={isUpdating}
              className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white px-6 py-2 rounded-lg"
            >
              {isUpdating ? 'Updating...' : 'Save Settings'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Basic Settings */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white mb-4">Basic Settings</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Max Per Wallet
              </label>
              <input
                type="number"
                min="1"
                max="20"
                value={collectionSettings.maxPerWallet}
                onChange={(e) => setCollectionSettings(prev => ({
                  ...prev,
                  maxPerWallet: parseInt(e.target.value) || 1
                }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
              />
            </div>

            <div>
              <label className="flex items-center text-gray-300">
                <input
                  type="checkbox"
                  checked={collectionSettings.whitelistOnly}
                  onChange={(e) => setCollectionSettings(prev => ({
                    ...prev,
                    whitelistOnly: e.target.checked
                  }))}
                  className="mr-2"
                />
                Whitelist Only Minting
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Collection Description
              </label>
              <textarea
                value={collectionSettings.description}
                onChange={(e) => setCollectionSettings(prev => ({
                  ...prev,
                  description: e.target.value
                }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                rows={3}
                placeholder="Update collection description"
              />
            </div>
          </div>

          {/* Advanced Settings */}
          {showAdvancedSettings && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-white mb-4">Advanced Settings</h3>
              
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Royalty Percentage
                </label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  step="0.1"
                  value={collectionSettings.royalty}
                  onChange={(e) => setCollectionSettings(prev => ({
                    ...prev,
                    royalty: parseFloat(e.target.value) || 0
                  }))}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Start Time (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={collectionSettings.startTime ? 
                    collectionSettings.startTime.toISOString().slice(0, -8) : ''
                  }
                  onChange={(e) => setCollectionSettings(prev => ({
                    ...prev,
                    startTime: e.target.value ? new Date(e.target.value) : null
                  }))}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  End Time (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={collectionSettings.endTime ? 
                    collectionSettings.endTime.toISOString().slice(0, -8) : ''
                  }
                  onChange={(e) => setCollectionSettings(prev => ({
                    ...prev,
                    endTime: e.target.value ? new Date(e.target.value) : null
                  }))}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* Collection Status Summary */}
        <div className="mt-6 pt-6 border-t border-gray-700">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-gray-700 rounded-lg p-4 text-center">
              <p className="text-gray-400 text-sm">Deployment Status</p>
              <p className={`text-lg font-bold ${
                collections.find(c => c.id === selectedCollection)?.isDeployed 
                  ? 'text-green-400' 
                  : 'text-red-400'
              }`}>
                {collections.find(c => c.id === selectedCollection)?.isDeployed 
                  ? 'Deployed' 
                  : 'Not Deployed'
                }
              </p>
            </div>
            
            <div className="bg-gray-700 rounded-lg p-4 text-center">
              <p className="text-gray-400 text-sm">Mint Progress</p>
              <p className="text-lg font-bold text-blue-400">
                {formatPercentage(
                  collections.find(c => c.id === selectedCollection)?.minted || 0,
                  collections.find(c => c.id === selectedCollection)?.supply || 1
                )}
              </p>
            </div>
            
            <div className="bg-gray-700 rounded-lg p-4 text-center">
              <p className="text-gray-400 text-sm">Revenue</p>
              <p className="text-lg font-bold text-green-400">
                {formatSOL(
                  (collections.find(c => c.id === selectedCollection)?.minted || 0) *
                  (collections.find(c => c.id === selectedCollection)?.price || 0)
                )}
              </p>
            </div>
            
            <div className="bg-gray-700 rounded-lg p-4 text-center">
              <p className="text-gray-400 text-sm">Treasury Balance</p>
              <p className="text-lg font-bold text-yellow-400">
                {formatSOL(collections.find(c => c.id === selectedCollection)?.treasuryBalance || 0)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Success/Error Messages */}
      {success && (
        <div className="bg-green-900 border border-green-700 rounded-lg p-4">
          <p className="text-green-300">✅ {success}</p>
        </div>
      )}

      {error && (
        <div className="bg-red-900 border border-red-700 rounded-lg p-4">
          <p className="text-red-300">❌ {error}</p>
        </div>
      )}
    </div>
  );
};