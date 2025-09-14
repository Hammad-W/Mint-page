// Price Controller for Real-time NFT Price Management
import React, { useState, useEffect } from 'react';
import { CANDY_MACHINE_CONFIGS, CollectionType } from '../../config/candy-machines';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { supabase } from '../../lib/supabase';
import { useApp } from '../../contexts/AppProvider';

interface PriceControlState {
  collection: CollectionType;
  currentPrice: number;
  currentWhitelistPrice: number;
  newPrice: number;
  newWhitelistPrice: number;
  isUpdating: boolean;
  lastUpdated: number;
}

interface PriceHistory {
  timestamp: number;
  oldPrice: number;
  newPrice: number;
  collection: CollectionType;
  txSignature?: string;
}

export const PriceController: React.FC = () => {
  const { checkPermission, logSecurityEvent } = useAdminAuth();
  const { addToast } = useApp();
  
  const [priceControls, setPriceControls] = useState<PriceControlState[]>([]);
  const [priceHistory, setPriceHistory] = useState<PriceHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);

  // Initialize price controls
  useEffect(() => {
    loadCurrentPrices();
    loadPriceHistory();
  }, []);

  const loadCurrentPrices = async () => {
    try {
      const controls: PriceControlState[] = [];
      
      // Get current prices from Supabase
      const { data: collections, error } = await supabase
        .from('collection_config')
        .select('collection_name, base_price_sol, whitelist_price_sol, updated_at');

      if (error) {
        console.error('Error fetching prices from Supabase:', error);
        throw error;
      }

      // Map each collection from config
      Object.entries(CANDY_MACHINE_CONFIGS).forEach(([id, config]) => {
        // Find Supabase data for this collection
        const supabaseData = collections?.find((col: any) => col.collection_name === id);
        
        // Use Supabase prices if available, otherwise use config defaults
        const currentPrice = supabaseData?.base_price_sol ?? config.price;
        const currentWhitelistPrice = supabaseData?.whitelist_price_sol ?? (config.price * 0.9);
        const lastUpdated = supabaseData?.updated_at ? new Date(supabaseData.updated_at).getTime() : 0;
        
        controls.push({
          collection: id as CollectionType,
          currentPrice,
          currentWhitelistPrice,
          newPrice: currentPrice,
          newWhitelistPrice: currentWhitelistPrice,
          isUpdating: false,
          lastUpdated
        });
      });
      
      setPriceControls(controls);
    } catch (error) {
      console.error('Failed to load prices from Supabase, using fallback:', error);
      
      // Fallback to localStorage if Supabase fails
      const controls: PriceControlState[] = [];
      Object.entries(CANDY_MACHINE_CONFIGS).forEach(([id, config]) => {
        const currentPrice = parseFloat(localStorage.getItem(`vntg_price_${id}`) || config.price.toString());
        const currentWhitelistPrice = parseFloat(localStorage.getItem(`vntg_whitelist_price_${id}`) || (config.price * 0.9).toString());
        
        controls.push({
          collection: id as CollectionType,
          currentPrice,
          currentWhitelistPrice,
          newPrice: currentPrice,
          newWhitelistPrice: currentWhitelistPrice,
          isUpdating: false,
          lastUpdated: parseInt(localStorage.getItem(`vntg_price_updated_${id}`) || '0')
        });
      });
      
      setPriceControls(controls);
    } finally {
      setIsLoading(false);
    }
  };

  const loadPriceHistory = () => {
    try {
      const history = JSON.parse(localStorage.getItem('vntg_price_history') || '[]');
      setPriceHistory(history.slice(-20)); // Keep last 20 entries
    } catch (error) {
      console.error('Error loading price history:', error);
    }
  };

  // Update price in Supabase with validation
  const updateCandyMachinePrice = async (collection: CollectionType, newBasePrice: number, newWhitelistPrice: number) => {
    if (!checkPermission('manage', 'pricing')) {
      addToast({
        type: 'error',
        message: 'Insufficient permissions for price updates'
      });
      return false;
    }

    // Validate price range (0.1 - 10 SOL)
    if (newBasePrice < 0.1 || newBasePrice > 10 || newWhitelistPrice < 0.1 || newWhitelistPrice > 10) {
      addToast({
        type: 'error',
        message: 'Price must be between 0.1 and 10 SOL'
      });
      return false;
    }

    // Validate that whitelist price is not higher than base price
    if (newWhitelistPrice > newBasePrice) {
      addToast({
        type: 'error',
        message: 'Whitelist price cannot be higher than base price'
      });
      return false;
    }

    setUpdateStatus(`Updating ${collection} prices...`);

    try {
      // Update local state immediately for responsive UI
      setPriceControls(prev => prev.map(control => 
        control.collection === collection 
          ? { ...control, isUpdating: true }
          : control
      ));

      // Get current prices for history
      const currentControl = priceControls.find(c => c.collection === collection);
      const oldBasePrice = currentControl?.currentPrice || 0;
      const oldWhitelistPrice = currentControl?.currentWhitelistPrice || 0;

      // Update prices in Supabase
      const { error } = await supabase
        .from('collection_config')
        .update({
          base_price_sol: newBasePrice,
          whitelist_price_sol: newWhitelistPrice,
          updated_at: new Date().toISOString()
        })
        .eq('collection_name', collection);

      if (error) {
        console.error('Error updating prices in Supabase:', error);
        throw error;
      }

      // Also update localStorage for immediate effect
      localStorage.setItem(`vntg_price_${collection}`, newBasePrice.toString());
      localStorage.setItem(`vntg_whitelist_price_${collection}`, newWhitelistPrice.toString());
      localStorage.setItem(`vntg_price_updated_${collection}`, Date.now().toString());

      // Add to price history
      const historyEntry: PriceHistory = {
        timestamp: Date.now(),
        oldPrice: oldBasePrice,
        newPrice: newBasePrice,
        collection,
        txSignature: `supabase_${Date.now()}`
      };

      const updatedHistory = [...priceHistory, historyEntry];
      setPriceHistory(updatedHistory);
      localStorage.setItem('vntg_price_history', JSON.stringify(updatedHistory));

      // Log security event
      logSecurityEvent({
        type: 'admin_action',
        details: { 
          action: 'price_update', 
          collection, 
          oldBasePrice,
          newBasePrice,
          oldWhitelistPrice,
          newWhitelistPrice,
          basePriceChange: newBasePrice - oldBasePrice,
          whitelistPriceChange: newWhitelistPrice - oldWhitelistPrice
        },
        severity: 'high'
      });

      // Dispatch custom event to notify user pages for real-time updates
      window.dispatchEvent(new CustomEvent('admin-price-change', {
        detail: { 
          collection, 
          oldBasePrice, 
          newBasePrice,
          oldWhitelistPrice,
          newWhitelistPrice,
          basePriceChange: newBasePrice - oldBasePrice,
          whitelistPriceChange: newWhitelistPrice - oldWhitelistPrice
        }
      }));

      // Update local state
      setPriceControls(prev => prev.map(control => 
        control.collection === collection 
          ? { 
              ...control, 
              currentPrice: newBasePrice,
              currentWhitelistPrice: newWhitelistPrice,
              newPrice: newBasePrice,
              newWhitelistPrice: newWhitelistPrice,
              isUpdating: false,
              lastUpdated: Date.now()
            }
          : control
      ));

      addToast({
        type: 'success',
        message: `✅ ${collection.toUpperCase()} prices updated successfully`
      });

      setUpdateStatus(`✅ Successfully updated ${collection} prices`);
      
      // Clear status after delay
      setTimeout(() => setUpdateStatus(null), 3000);

      return true;

    } catch (error: any) {
      console.error('Price update error:', error);
      
      addToast({
        type: 'error',
        message: `❌ Failed to update prices: ${error.message || 'Unknown error'}`
      });

      setUpdateStatus(`❌ Failed to update prices: ${error.message || 'Unknown error'}`);
      
      // Reset updating state
      setPriceControls(prev => prev.map(control => 
        control.collection === collection 
          ? { ...control, isUpdating: false }
          : control
      ));

      setTimeout(() => setUpdateStatus(null), 5000);
      return false;
    }
  };

  // Quick price adjustments for base price
  const adjustBasePrice = (collection: CollectionType, adjustment: number) => {
    const control = priceControls.find(c => c.collection === collection);
    if (!control) return;

    const newPrice = Math.max(0.1, Math.min(10, control.newPrice + adjustment)); // 0.1 - 10 SOL
    updateBasePriceInput(collection, newPrice);
  };

  // Quick price adjustments for whitelist price
  const adjustWhitelistPrice = (collection: CollectionType, adjustment: number) => {
    const control = priceControls.find(c => c.collection === collection);
    if (!control) return;

    const newPrice = Math.max(0.1, Math.min(10, control.newWhitelistPrice + adjustment)); // 0.1 - 10 SOL
    updateWhitelistPriceInput(collection, newPrice);
  };

  const updateBasePriceInput = (collection: CollectionType, price: number) => {
    setPriceControls(prev => prev.map(control => 
      control.collection === collection 
        ? { ...control, newPrice: Math.max(0.1, Math.min(10, price)) }
        : control
    ));
  };

  const updateWhitelistPriceInput = (collection: CollectionType, price: number) => {
    setPriceControls(prev => prev.map(control => 
      control.collection === collection 
        ? { ...control, newWhitelistPrice: Math.max(0.1, Math.min(10, price)) }
        : control
    ));
  };

  // Flash sale preset - applies to both base and whitelist prices
  const applyFlashSale = (collection: CollectionType, discountPercent: number) => {
    const control = priceControls.find(c => c.collection === collection);
    if (!control) return;

    const discountedBasePrice = control.currentPrice * (1 - discountPercent / 100);
    const discountedWhitelistPrice = control.currentWhitelistPrice * (1 - discountPercent / 100);
    
    updateBasePriceInput(collection, Math.max(0.1, discountedBasePrice));
    updateWhitelistPriceInput(collection, Math.max(0.1, discountedWhitelistPrice));
  };

  const formatSOL = (amount: number) => `${amount.toFixed(2)} SOL`;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white">Real-time Price Control</h2>
        <p className="text-gray-400 mt-1">Instant price adjustments during live mint events</p>
      </div>

      {/* Status Message */}
      {updateStatus && (
        <div className={`p-4 rounded-lg ${
          updateStatus.includes('✅') ? 'bg-green-900 border border-green-700' :
          updateStatus.includes('❌') ? 'bg-red-900 border border-red-700' :
          'bg-blue-900 border border-blue-700'
        }`}>
          <p className={`${
            updateStatus.includes('✅') ? 'text-green-300' :
            updateStatus.includes('❌') ? 'text-red-300' :
            'text-blue-300'
          }`}>
            {updateStatus}
          </p>
        </div>
      )}

      {/* Price Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {priceControls.map((control) => {
          const config = CANDY_MACHINE_CONFIGS[control.collection];
          const priceChange = control.newPrice - control.currentPrice;
          const priceChangePercent = control.currentPrice > 0 ? (priceChange / control.currentPrice) * 100 : 0;

          return (
            <div key={control.collection} className="bg-gray-700 rounded-lg p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-white">{config.name}</h3>
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  control.isUpdating ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'
                }`}>
                  {control.isUpdating ? 'Updating...' : 'Live'}
                </span>
              </div>

              {/* Current Price Display */}
              <div className="mb-4">
                <div className="text-sm text-gray-400 mb-1">Current Price</div>
                <div className="text-2xl font-bold text-white">{formatSOL(control.currentPrice)}</div>
                {control.lastUpdated > 0 && (
                  <div className="text-xs text-gray-500 mt-1">
                    Last updated: {new Date(control.lastUpdated).toLocaleTimeString()}
                  </div>
                )}
              </div>

              {/* Price Input */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-300 mb-2">New Price (SOL)</label>
                <div className="flex space-x-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={control.newPrice}
                    onChange={(e) => updateBasePriceInput(control.collection, parseFloat(e.target.value) || 0)}
                    className="flex-1 px-3 py-2 bg-gray-600 border border-gray-500 rounded-md text-white"
                    disabled={control.isUpdating}
                  />
                  <button
                    onClick={() => updateCandyMachinePrice(control.collection, control.newPrice, control.newWhitelistPrice)}
                    disabled={control.isUpdating || control.newPrice === control.currentPrice}
                    className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-md font-medium"
                  >
                    {control.isUpdating ? '⏳' : 'Update'}
                  </button>
                </div>

                {/* Price Change Indicator */}
                {priceChange !== 0 && (
                  <div className={`text-sm mt-2 ${
                    priceChange > 0 ? 'text-red-400' : 'text-green-400'
                  }`}>
                    {priceChange > 0 ? '↗' : '↘'} {formatSOL(Math.abs(priceChange))} 
                    ({priceChangePercent > 0 ? '+' : ''}{priceChangePercent.toFixed(1)}%)
                  </div>
                )}
              </div>

              {/* Quick Adjustments */}
              <div className="mb-4">
                <div className="text-sm text-gray-400 mb-2">Quick Adjustments</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => adjustBasePrice(control.collection, 0.1)}
                    className="bg-green-600 hover:bg-green-700 text-white py-1 px-3 rounded text-sm"
                    disabled={control.isUpdating}
                  >
                    +0.1 SOL
                  </button>
                  <button
                    onClick={() => adjustBasePrice(control.collection, -0.1)}
                    className="bg-red-600 hover:bg-red-700 text-white py-1 px-3 rounded text-sm"
                    disabled={control.isUpdating}
                  >
                    -0.1 SOL
                  </button>
                  <button
                    onClick={() => adjustBasePrice(control.collection, 0.5)}
                    className="bg-green-600 hover:bg-green-700 text-white py-1 px-3 rounded text-sm"
                    disabled={control.isUpdating}
                  >
                    +0.5 SOL
                  </button>
                  <button
                    onClick={() => adjustBasePrice(control.collection, -0.5)}
                    className="bg-red-600 hover:bg-red-700 text-white py-1 px-3 rounded text-sm"
                    disabled={control.isUpdating}
                  >
                    -0.5 SOL
                  </button>
                </div>
              </div>

              {/* Flash Sale Presets */}
              <div>
                <div className="text-sm text-gray-400 mb-2">Flash Sale Presets</div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => applyFlashSale(control.collection, 10)}
                    className="bg-orange-600 hover:bg-orange-700 text-white py-1 px-2 rounded text-xs"
                    disabled={control.isUpdating}
                  >
                    -10%
                  </button>
                  <button
                    onClick={() => applyFlashSale(control.collection, 25)}
                    className="bg-orange-600 hover:bg-orange-700 text-white py-1 px-2 rounded text-xs"
                    disabled={control.isUpdating}
                  >
                    -25%
                  </button>
                  <button
                    onClick={() => applyFlashSale(control.collection, 50)}
                    className="bg-orange-600 hover:bg-orange-700 text-white py-1 px-2 rounded text-xs"
                    disabled={control.isUpdating}
                  >
                    -50%
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Price History */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">📈 Recent Price Changes</h3>
        
        {priceHistory.length > 0 ? (
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {priceHistory.slice().reverse().map((entry, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-600 rounded">
                <div>
                  <div className="text-white font-medium">
                    {CANDY_MACHINE_CONFIGS[entry.collection].name}
                  </div>
                  <div className="text-sm text-gray-300">
                    {formatSOL(entry.oldPrice)} → {formatSOL(entry.newPrice)}
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-sm font-medium ${
                    entry.newPrice > entry.oldPrice ? 'text-red-400' : 'text-green-400'
                  }`}>
                    {entry.newPrice > entry.oldPrice ? '↗' : '↘'} 
                    {((entry.newPrice - entry.oldPrice) / entry.oldPrice * 100).toFixed(1)}%
                  </div>
                  <div className="text-xs text-gray-400">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center text-gray-400 py-8">
            No price changes recorded yet
          </div>
        )}
      </div>
    </div>
  );
};

export default PriceController;