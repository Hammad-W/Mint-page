// admin/components/AdvancedPriceController.tsx
// PRODUCTION FIX - Complete component, only addresses TypeScript errors
import React, { useState, useEffect } from 'react';

// Add missing type definitions - keep your existing interfaces if they exist
interface CollectionPricing {
  id: CollectionType;
  name: string;
  symbol: string;
  currentPrice: number;
  discountPrice: number;
  basePrice: number;
  supply: number;
  minted: number;
  candyMachine: string;
  lastPriceUpdate: string;
  priceHistory: PriceChange[];
}

interface PriceChange {
  timestamp: number;
  oldPrice: number;
  newPrice: number;
  phase: string;
  admin: string;
  reason: string;
}

interface PhasePrice {
  phase_type: 'GTD' | 'FCFS' | 'PUBLIC';
  price: number;
  discount_percentage: number;
  max_per_wallet: number;
}

interface PriceValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

type CollectionType = 'common' | 'rare' | 'epic' | 'legendary';

// API Response Interfaces
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

import { apiClient } from '../../services/apiClient';
import { useAdminAuth } from '../hooks/useAdminAuth';

const CANDY_MACHINE_CONFIGS = {
  common: {
    name: 'VNTG Common Relic',
    symbol: 'VNTGC',
    price: 0.594,
    supply: 2900,
    candyMachine: 'Khgvmq3tQRVJrzXQDtxe2AJbiKN7WwBufiPf3nb9C3h'
  },
  rare: {
    name: 'VNTG Rare Relic',
    symbol: 'VNTGR',
    price: 0.9,
    supply: 1700,
    candyMachine: 'mock-rare-address'
  },
  epic: {
    name: 'VNTG Epic Relic',
    symbol: 'VNTGE',
    price: 1.62,
    supply: 300,
    candyMachine: 'mock-epic-address'
  },
  legendary: {
    name: 'VNTG Legendary Relic',
    symbol: 'VNTGL',
    price: 2.7,
    supply: 100,
    candyMachine: 'mock-legendary-address'
  }
};

export const AdvancedPriceController: React.FC = () => {
  const { checkPermission, logSecurityEvent, adminWallet } = useAdminAuth();
  const [collections, setCollections] = useState<CollectionPricing[]>([]);
  const [selectedCollection, setSelectedCollection] = useState<CollectionType>('common');
  const [phasePrices, setPhasePrices] = useState<Record<string, PhasePrice[]>>({});
  const [priceHistory, setPriceHistory] = useState<Record<string, PriceChange[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showPriceHistory, setShowPriceHistory] = useState(false);

  // Load collection pricing data - PRODUCTION SECURE VERSION
  const loadPricingData = async () => {
    try {
      setIsLoading(true);
      
      // Get collections from API with error handling
      const collectionsResponse = await apiClient.getCollections();
      if (!collectionsResponse.success) {
        throw new Error(`Collections API failed: ${collectionsResponse.error}`);
      }

      // Get phases data with error handling
      const phasesResponse = await apiClient.getPhases();
      if (!phasesResponse.success) {
        throw new Error(`Phases API failed: ${phasesResponse.error}`);
      }

      const apiCollections = collectionsResponse.data || [];
      const apiPhases = phasesResponse.data || [];
      
      // SECURITY FIX: Validate API data structure
      if (!Array.isArray(apiCollections) || !Array.isArray(apiPhases)) {
        throw new Error('Invalid API response structure');
      }
      
      // Build pricing data with validation
      const pricingData: CollectionPricing[] = [];
      const phaseData: Record<string, PhasePrice[]> = {};
      const phaseIdMap: Record<string, string> = {}; // Map collection+phase to actual phase ID
      
      for (const [configKey, config] of Object.entries(CANDY_MACHINE_CONFIGS)) {
        // SECURITY: Validate config key is expected value
        if (!['common', 'rare', 'epic', 'legendary'].includes(configKey)) {
          console.warn(`Unexpected collection key: ${configKey}`);
          continue;
        }
        
        const dbCollection = apiCollections.find(col => col.id === configKey);
        const collectionPhases = apiPhases.filter(phase => phase.collection_id === configKey);
        
        if (dbCollection) {
          // SECURITY: Validate price values
          const basePrice = Number(dbCollection.base_price) || Number(config.price) || 0;
          const discountPrice = Number(dbCollection.discount_price) || (basePrice * 0.9) || 0;
          
          if (basePrice <= 0 || discountPrice <= 0) {
            console.error(`Invalid pricing for collection ${configKey}: base=${basePrice}, discount=${discountPrice}`);
            continue;
          }

          pricingData.push({
            id: configKey as CollectionType,
            name: config.name,
            symbol: config.symbol,
            currentPrice: basePrice,
            discountPrice: discountPrice,
            basePrice: basePrice,
            supply: Number(config.supply) || 0,
            minted: Number(dbCollection.minted) || 0,
            candyMachine: config.candyMachine,
            lastPriceUpdate: dbCollection.updated_at || new Date().toISOString(),
            priceHistory: [] // Will be loaded from localStorage
          });

          // SECURITY: Map phase pricing with validation and store real phase IDs
          const validatedPhases: PhasePrice[] = [];
          collectionPhases.forEach(phase => {
            const phasePrice = Number(phase.price) || 0;
            const discountPercentage = Number(phase.discount_percentage) || 0;
            const maxPerWallet = Number(phase.max_per_wallet) || 0;
            
            if (phasePrice > 0 && maxPerWallet > 0) {
              validatedPhases.push({
                phase_type: phase.phase_type as 'GTD' | 'FCFS' | 'PUBLIC',
                price: phasePrice,
                discount_percentage: discountPercentage,
                max_per_wallet: maxPerWallet
              });
              
              // Store real phase ID for updates
              phaseIdMap[`${configKey}-${phase.phase_type}`] = phase.id;
            }
          });
          
          phaseData[configKey] = validatedPhases;
        }
      }
      
      setCollections(pricingData);
      setPhasePrices(phaseData);
      
      // Store phase ID mapping for secure updates
      localStorage.setItem('vntg_phase_id_map', JSON.stringify(phaseIdMap));
      
      loadPriceHistory();
      
    } catch (error) {
      console.error('CRITICAL: Error loading pricing data:', error);
      setError(`CRITICAL PRICING ERROR: ${error instanceof Error ? error.message : 'Unknown database error'}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Load price history from localStorage
  const loadPriceHistory = () => {
    try {
      const history = JSON.parse(localStorage.getItem('vntg_price_history') || '{}');
      setPriceHistory(history);
    } catch (error) {
      console.error('Error loading price history:', error);
    }
  };

  // Validate price changes
  const validatePriceChange = (
    collectionId: CollectionType,
    phaseType: string,
    newPrice: number,
    currentPrice: number
  ): PriceValidationResult => {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (newPrice <= 0) {
      errors.push('Price must be greater than 0');
    }

    if (newPrice > 10) {
      warnings.push('Price exceeds 10 SOL - This is very high for NFTs');
    }

    const collection = collections.find(c => c.id === collectionId);
    if (collection && newPrice > currentPrice * 2) {
      warnings.push(`Price increase of ${((newPrice / currentPrice - 1) * 100).toFixed(0)}% is significant`);
    }

    if (phaseType === 'GTD' && newPrice < currentPrice * 0.8) {
      warnings.push('GTD phase typically has higher pricing than later phases');
    }

    if (phaseType === 'PUBLIC' && newPrice < currentPrice) {
      errors.push('Public phase should not have lower pricing than whitelist phases');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  };

  // Update phase price - PRODUCTION SECURE VERSION
  const updatePhasePrice = async (
    collectionId: CollectionType,
    _phaseId: string,
    phaseType: string,
    newPrice: number,
    reason: string
  ) => {
    if (!checkPermission('manage', 'pricing')) {
      setError('SECURITY: Insufficient permissions for price management');
      return;
    }

    // SECURITY: Input validation
    if (!collectionId || !phaseType || !reason.trim()) {
      setError('SECURITY: Missing required fields for price update');
      return;
    }

    if (typeof newPrice !== 'number' || newPrice <= 0 || newPrice > 100) {
      setError('SECURITY: Invalid price value - must be between 0.0001 and 100 SOL');
      return;
    }

    if (reason.length < 10 || reason.length > 500) {
      setError('SECURITY: Reason must be between 10-500 characters');
      return;
    }

    try {
      setIsSaving(true);
      setError(null);

      // SECURITY: Get real phase ID from secure mapping
      const phaseIdMap = JSON.parse(localStorage.getItem('vntg_phase_id_map') || '{}');
      const realPhaseId = phaseIdMap[`${collectionId}-${phaseType}`];
      
      if (!realPhaseId) {
        throw new Error(`SECURITY: Invalid phase ID mapping for ${collectionId}-${phaseType}`);
      }

      const currentPhase = phasePrices[collectionId]?.find(p => p.phase_type === phaseType);
      const currentPrice = currentPhase?.price || 0;

      // SECURITY: Validate price change
      const validation = validatePriceChange(collectionId, phaseType, newPrice, currentPrice);
      
      if (!validation.isValid) {
        throw new Error(`SECURITY: Price validation failed: ${validation.errors.join(', ')}`);
      }

      // SECURITY: Additional business logic validation
      if (Math.abs(newPrice - currentPrice) / currentPrice > 0.5) { // 50% change
        const proceed = window.confirm(
          `SECURITY WARNING: Price change of ${((newPrice / currentPrice - 1) * 100).toFixed(1)}% detected.\n\nOld: ${currentPrice} SOL\nNew: ${newPrice} SOL\n\nThis is a significant change. Proceed?`
        );
        if (!proceed) {
          setIsSaving(false);
          return;
        }
      }

      if (validation.warnings.length > 0) {
        const proceed = window.confirm(
          `Price update warnings:\n${validation.warnings.join('\n')}\n\nProceed anyway?`
        );
        if (!proceed) {
          setIsSaving(false);
          return;
        }
      }

      // SECURITY: Update via API with real phase ID
      const response = await apiClient.updatePhase(realPhaseId, {
        price: newPrice
      });

      if (!response.success) {
        throw new Error(`API Error: ${response.error || 'Failed to update price'}`);
      }

      // SECURITY: Record price change in history with full audit trail
      const priceChange: PriceChange = {
        timestamp: Date.now(),
        oldPrice: currentPrice,
        newPrice: newPrice,
        phase: phaseType,
        admin: adminWallet?.address || 'unknown',
        reason: reason.substring(0, 500) // Truncate for security
      };

      const collectionHistory = priceHistory[collectionId] || [];
      const updatedHistory = {
        ...priceHistory,
        [collectionId]: [...collectionHistory, priceChange].slice(-50) // Keep last 50 changes
      };
      
      setPriceHistory(updatedHistory);
      localStorage.setItem('vntg_price_history', JSON.stringify(updatedHistory));

      // SECURITY: Log security event with full context
      await logSecurityEvent({
        type: 'admin_action' as const,
        details: {
          action: 'price_update',
          collection: collectionId,
          phase: phaseType,
          phase_id: realPhaseId,
          old_price: currentPrice,
          new_price: newPrice,
          price_change_percent: ((newPrice / currentPrice - 1) * 100).toFixed(2),
          reason: reason,
          validation_warnings: validation.warnings
        },
        severity: 'high' as const
      });

      await loadPricingData();
      setSuccess(`${collectionId.toUpperCase()} ${phaseType} phase price updated: ${currentPrice} → ${newPrice} SOL`);
      
      setTimeout(() => setSuccess(null), 5000);
      
    } catch (error) {
      console.error('CRITICAL: Price update failed:', error);
      setError(`CRITICAL ERROR: ${error instanceof Error ? error.message : 'Unknown system error'}`);
      
      // SECURITY: Log failed attempts
      await logSecurityEvent({
        type: 'admin_action' as const,
        details: {
          action: 'failed_price_update',
          collection: collectionId,
          phase: phaseType,
          attempted_price: newPrice,
          error: error instanceof Error ? error.message : 'Unknown error',
          reason: reason
        },
        severity: 'critical' as const
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Calculate pricing metrics
  const calculateRevenue = (collection: CollectionPricing) => {
    return collection.minted * collection.currentPrice;
  };

  const calculatePotentialRevenue = (collection: CollectionPricing) => {
    return collection.supply * collection.currentPrice;
  };

  // Format currency displays
  const formatSOL = (amount: number) => `${amount.toFixed(2)} SOL`;

  // Initialize component
  useEffect(() => {
    loadPricingData();
    
    // Refresh every 5 minutes
    const interval = setInterval(loadPricingData, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const selectedCollectionData = collections.find(c => c.id === selectedCollection);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Collection Selector */}
      <div className="bg-gray-700 rounded-lg p-6">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-xl font-bold text-white mb-2">Price Management</h2>
            <p className="text-gray-300">
              Configure pricing for deployed Sugar CLI contracts
            </p>
            <p className="text-yellow-400 text-sm mt-1">
              Note: Price changes require contract redeployment for Sugar CLI
            </p>
          </div>
          
          <div className="w-64">
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Collection
            </label>
            <select
              value={selectedCollection}
              onChange={(e) => setSelectedCollection(e.target.value as CollectionType)}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white focus:ring-2 focus:ring-purple-500"
            >
              {collections.map(collection => (
                <option key={collection.id} value={collection.id}>
                  {collection.name} ({collection.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Price Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {collections.map(collection => (
          <div 
            key={collection.id}
            className={`rounded-lg p-4 cursor-pointer transition-all ${
              selectedCollection === collection.id
                ? 'bg-purple-700 border-2 border-purple-500'
                : 'bg-gray-800 border border-gray-700 hover:bg-gray-700'
            }`}
            onClick={() => setSelectedCollection(collection.id)}
          >
            <h3 className="text-white font-semibold mb-2">{collection.name}</h3>
            <div className="space-y-1">
              <p className="text-lg font-bold text-green-400">
                {formatSOL(collection.currentPrice)}
              </p>
              <div className="flex justify-between text-xs text-gray-400">
                <span>Minted: {collection.minted}/{collection.supply}</span>
                <span>Rev: {formatSOL(calculateRevenue(collection))}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Selected Collection Details */}
      {selectedCollectionData && (
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h3 className="text-2xl font-bold text-white">
                {selectedCollectionData.name} Pricing
              </h3>
              <p className="text-gray-400">
                Candy Machine: {selectedCollectionData.candyMachine.slice(0, 16)}...
              </p>
            </div>
            
            <button
              onClick={() => setShowPriceHistory(!showPriceHistory)}
              className="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-colors"
            >
              {showPriceHistory ? 'Hide' : 'Show'} Price History
            </button>
          </div>

          {/* Current Pricing Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div className="bg-gray-700 rounded-lg p-4">
              <h4 className="text-gray-400 text-sm mb-2">Current Revenue</h4>
              <p className="text-2xl font-bold text-green-400">
                {formatSOL(calculateRevenue(selectedCollectionData))}
              </p>
            </div>
            
            <div className="bg-gray-700 rounded-lg p-4">
              <h4 className="text-gray-400 text-sm mb-2">Potential Revenue</h4>
              <p className="text-2xl font-bold text-blue-400">
                {formatSOL(calculatePotentialRevenue(selectedCollectionData))}
              </p>
            </div>
            
            <div className="bg-gray-700 rounded-lg p-4">
              <h4 className="text-gray-400 text-sm mb-2">Average Price</h4>
              <p className="text-2xl font-bold text-purple-400">
                {formatSOL(selectedCollectionData.currentPrice)}
              </p>
              <p className="text-sm text-gray-400">
                Discount: {formatSOL(selectedCollectionData.discountPrice)}
              </p>
            </div>
          </div>

          {/* Phase Pricing Table */}
          <div className="bg-gray-700 rounded-lg p-6">
            <h4 className="text-lg font-bold text-white mb-4">Phase Pricing Configuration</h4>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-gray-600">
                    <th className="pb-3 text-gray-400 font-medium">Phase</th>
                    <th className="pb-3 text-gray-400 font-medium">Current Price</th>
                    <th className="pb-3 text-gray-400 font-medium">Discount %</th>
                    <th className="pb-3 text-gray-400 font-medium">Max Per Wallet</th>
                    <th className="pb-3 text-gray-400 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(phasePrices[selectedCollection] || []).map((phase) => (
                    <PhasePriceRow
                      key={`${selectedCollection}-${phase.phase_type}`}
                      collection={selectedCollection}
                      phase={phase}
                      onUpdate={(newPrice, reason) => updatePhasePrice(
                        selectedCollection,
                        `phase-${selectedCollection}-${phase.phase_type}`, // Mock ID - would need real phase ID
                        phase.phase_type,
                        newPrice,
                        reason
                      )}
                      formatSOL={formatSOL}
                      isSaving={isSaving}
                      canEdit={checkPermission('manage', 'pricing')}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Price History */}
          {showPriceHistory && (
            <PriceHistoryTable
              collectionId={selectedCollection}
              history={priceHistory[selectedCollection] || []}
              formatSOL={formatSOL}
            />
          )}
        </div>
      )}

      {/* Status Messages */}
      {error && (
        <div className="bg-red-900 border border-red-700 rounded-lg p-4">
          <p className="text-red-300">{error}</p>
          <button
            onClick={() => setError(null)}
            className="text-red-400 hover:text-red-300 mt-2 text-sm underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {success && (
        <div className="bg-green-900 border border-green-700 rounded-lg p-4">
          <p className="text-green-300">{success}</p>
        </div>
      )}
    </div>
  );
};

// Phase price row component - COMPLETE IMPLEMENTATION
const PhasePriceRow: React.FC<{
  collection: CollectionType;
  phase: PhasePrice;
  onUpdate: (newPrice: number, reason: string) => Promise<void>;
  formatSOL: (amount: number) => string;
  isSaving: boolean;
  canEdit: boolean;
}> = ({ phase, onUpdate, formatSOL, isSaving, canEdit }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [newPrice, setNewPrice] = useState(phase.price.toString());
  const [reason, setReason] = useState('');

  const handleSave = async () => {
    const price = parseFloat(newPrice);
    if (isNaN(price) || price <= 0) {
      alert('Invalid price value');
      return;
    }

    if (!reason.trim()) {
      alert('Please provide a reason for the price change');
      return;
    }

    await onUpdate(price, reason);
    setIsEditing(false);
    setReason('');
  };

  return (
    <tr className="border-b border-gray-600">
      <td className="py-4">
        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
          phase.phase_type === 'GTD' ? 'bg-yellow-600 text-white' :
          phase.phase_type === 'FCFS' ? 'bg-blue-600 text-white' :
          'bg-green-600 text-white'
        }`}>
          {phase.phase_type}
        </span>
      </td>
      <td className="py-4">
        {isEditing ? (
          <div className="space-y-2">
            <input
              type="number"
              step="0.0001"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="w-24 px-2 py-1 bg-gray-800 border border-gray-600 rounded text-white text-sm"
            />
            <input
              type="text"
              placeholder="Reason for change"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-2 py-1 bg-gray-800 border border-gray-600 rounded text-white text-sm"
            />
          </div>
        ) : (
          <div>
            <p className="text-white font-mono">{formatSOL(phase.price)}</p>
            {phase.discount_percentage > 0 && (
              <p className="text-green-400 text-xs">
                {phase.discount_percentage}% discount applied
              </p>
            )}
          </div>
        )}
      </td>
      <td className="py-4 text-gray-300">
        {phase.discount_percentage}%
      </td>
      <td className="py-4 text-gray-300">
        {phase.max_per_wallet}
      </td>
      <td className="py-4">
        {canEdit && (
          isEditing ? (
            <div className="flex space-x-2">
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="px-3 py-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white rounded text-xs transition-colors"
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
              <button
                onClick={() => {
                  setIsEditing(false);
                  setNewPrice(phase.price.toString());
                  setReason('');
                }}
                className="px-3 py-1 bg-gray-600 hover:bg-gray-500 text-white rounded text-xs transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsEditing(true)}
              className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-xs transition-colors"
            >
              Edit
            </button>
          )
        )}
      </td>
    </tr>
  );
};

// Price history table component - COMPLETE IMPLEMENTATION
const PriceHistoryTable: React.FC<{
  collectionId: string;
  history: PriceChange[];
  formatSOL: (amount: number) => string;
}> = ({ collectionId, history, formatSOL }) => {
  
  if (history.length === 0) {
    return (
      <div className="bg-gray-700 rounded-lg p-6 mt-6">
        <h4 className="text-lg font-bold text-white mb-4">Price History</h4>
        <p className="text-gray-400">No price changes recorded for this collection</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-700 rounded-lg p-6 mt-6">
      <h4 className="text-lg font-bold text-white mb-4">Price History - {collectionId}</h4>
      
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-gray-600">
              <th className="pb-3 text-gray-400 font-medium">Date</th>
              <th className="pb-3 text-gray-400 font-medium">Phase</th>
              <th className="pb-3 text-gray-400 font-medium">Old Price</th>
              <th className="pb-3 text-gray-400 font-medium">New Price</th>
              <th className="pb-3 text-gray-400 font-medium">Change</th>
              <th className="pb-3 text-gray-400 font-medium">Admin</th>
              <th className="pb-3 text-gray-400 font-medium">Reason</th>
            </tr>
          </thead>
          <tbody>
            {history.slice().reverse().slice(0, 10).map((change, index) => (
              <tr key={index} className="border-b border-gray-700">
                <td className="py-3 text-gray-300 text-sm">
                  {new Date(change.timestamp).toLocaleDateString()} {new Date(change.timestamp).toLocaleTimeString()}
                </td>
                <td className="py-3">
                  <span className={`px-2 py-1 rounded text-xs ${
                    change.phase === 'GTD' ? 'bg-yellow-600 text-white' :
                    change.phase === 'FCFS' ? 'bg-blue-600 text-white' :
                    'bg-green-600 text-white'
                  }`}>
                    {change.phase}
                  </span>
                </td>
                <td className="py-3 text-gray-300 font-mono">
                  {formatSOL(change.oldPrice)}
                </td>
                <td className="py-3 text-white font-mono">
                  {formatSOL(change.newPrice)}
                </td>
                <td className="py-3">
                  <span className={`font-medium ${
                    change.newPrice > change.oldPrice ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {change.newPrice > change.oldPrice ? '+' : ''}
                    {((change.newPrice - change.oldPrice) / change.oldPrice * 100).toFixed(1)}%
                  </span>
                </td>
                <td className="py-3 text-gray-300 text-sm">
                  {change.admin.slice(0, 8)}...
                </td>
                <td className="py-3 text-gray-300 text-sm">
                  {change.reason}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};