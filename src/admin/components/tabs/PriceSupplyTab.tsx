// Price & Supply Tab - Configure pricing and supply per tier
import React, { useState, useEffect } from 'react';
import { COLLECTIONS } from '../../../data/collections';
import TierManager, { CollectionTierConfig } from '../../../config/tierConfig';

export const PriceSupplyTab: React.FC = () => {
  const [selectedCollection, setSelectedCollection] = useState(COLLECTIONS[0]?.id || 'common');
  const [tierConfig, setTierConfig] = useState<CollectionTierConfig>(TierManager.getTierConfig(selectedCollection));
  const [unsavedChanges, setUnsavedChanges] = useState(false);

  useEffect(() => {
    const config = TierManager.getTierConfig(selectedCollection);
    setTierConfig(config);
    setUnsavedChanges(false);
  }, [selectedCollection]);

  const updateBasePrice = (newPrice: number) => {
    const updatedConfig = { ...tierConfig };
    updatedConfig.basePrice = newPrice;
    
    // Auto-update tier prices based on discount percentages
    updatedConfig.tiers.gtd.price = newPrice * (1 - updatedConfig.tiers.gtd.discountPercent / 100);
    updatedConfig.tiers.fcfs.price = newPrice * (1 - updatedConfig.tiers.fcfs.discountPercent / 100);
    updatedConfig.tiers.public.price = newPrice; // Public is always full price
    
    setTierConfig(updatedConfig);
    setUnsavedChanges(true);
  };

  const updateTierPrice = (tierName: keyof CollectionTierConfig['tiers'], price: number) => {
    const updatedConfig = { ...tierConfig };
    updatedConfig.tiers[tierName].price = price;
    
    // Calculate discount percentage based on base price
    const discountPercent = ((updatedConfig.basePrice - price) / updatedConfig.basePrice) * 100;
    updatedConfig.tiers[tierName].discountPercent = Math.max(0, Math.round(discountPercent));
    
    setTierConfig(updatedConfig);
    setUnsavedChanges(true);
  };

  const updateTierDiscount = (tierName: keyof CollectionTierConfig['tiers'], discountPercent: number) => {
    const updatedConfig = { ...tierConfig };
    updatedConfig.tiers[tierName].discountPercent = discountPercent;
    
    // Calculate price based on discount
    const newPrice = updatedConfig.basePrice * (1 - discountPercent / 100);
    updatedConfig.tiers[tierName].price = Math.round(newPrice * 1000) / 1000; // Round to 3 decimals
    
    setTierConfig(updatedConfig);
    setUnsavedChanges(true);
  };

  const updateTierSupply = (tierName: keyof CollectionTierConfig['tiers'], supply: number) => {
    const updatedConfig = { ...tierConfig };
    updatedConfig.tiers[tierName].maxSupply = supply;
    updatedConfig.tiers[tierName].currentSupply = supply; // Reset current supply to max
    
    setTierConfig(updatedConfig);
    setUnsavedChanges(true);
  };

  const updateTotalSupply = (newSupply: number) => {
    const updatedConfig = { ...tierConfig };
    updatedConfig.totalSupply = newSupply;
    
    // Auto-distribute supply across tiers if not manually set
    const gtdSupply = Math.floor(newSupply * 0.1); // 10% for GTD
    const fcfsSupply = Math.floor(newSupply * 0.15); // 15% for FCFS
    const publicSupply = newSupply - gtdSupply - fcfsSupply; // Remaining for public
    
    updatedConfig.tiers.gtd.maxSupply = gtdSupply;
    updatedConfig.tiers.gtd.currentSupply = gtdSupply;
    updatedConfig.tiers.fcfs.maxSupply = fcfsSupply;
    updatedConfig.tiers.fcfs.currentSupply = fcfsSupply;
    updatedConfig.tiers.public.maxSupply = publicSupply;
    updatedConfig.tiers.public.currentSupply = publicSupply;
    
    setTierConfig(updatedConfig);
    setUnsavedChanges(true);
  };

  const updateMaxPerWallet = (tierName: keyof CollectionTierConfig['tiers'], maxPerWallet: number) => {
    const updatedConfig = { ...tierConfig };
    updatedConfig.tiers[tierName].maxPerWallet = maxPerWallet;
    
    setTierConfig(updatedConfig);
    setUnsavedChanges(true);
  };

  const saveChanges = () => {
    TierManager.saveTierConfig(tierConfig);
    setUnsavedChanges(false);
    
    window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
      detail: { message: `💰 Price & supply settings saved for ${selectedCollection.toUpperCase()}` }
    }));
  };

  const resetToDefaults = () => {
    if (window.confirm('Reset all price & supply settings to defaults?')) {
      const defaultConfig = TierManager.getTierConfig(selectedCollection);
      setTierConfig(defaultConfig);
      setUnsavedChanges(true);
    }
  };

  const calculateRevenue = () => {
    const gtdRevenue = (tierConfig.tiers.gtd.maxSupply - tierConfig.tiers.gtd.currentSupply) * tierConfig.tiers.gtd.price;
    const fcfsRevenue = (tierConfig.tiers.fcfs.maxSupply - tierConfig.tiers.fcfs.currentSupply) * tierConfig.tiers.fcfs.price;
    const publicRevenue = (tierConfig.tiers.public.maxSupply - tierConfig.tiers.public.currentSupply) * tierConfig.tiers.public.price;
    
    return {
      gtd: gtdRevenue,
      fcfs: fcfsRevenue,
      public: publicRevenue,
      total: gtdRevenue + fcfsRevenue + publicRevenue,
      potential: (tierConfig.totalSupply * tierConfig.basePrice)
    };
  };

  const revenue = calculateRevenue();

  return (
    <div className="space-y-6">
      {/* Collection Selector */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">🎯 Select Collection</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {COLLECTIONS.map((collection) => (
            <button
              key={collection.id}
              onClick={() => setSelectedCollection(collection.id)}
              className={`p-3 rounded-lg border transition-all ${
                selectedCollection === collection.id
                  ? 'border-blue-500 bg-blue-900/20 text-blue-300'
                  : 'border-gray-600 bg-gray-800 text-gray-300 hover:border-gray-500'
              }`}
            >
              <div className="font-medium capitalize">{collection.id}</div>
              <div className="text-xs text-gray-400">{collection.rarity}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Save/Reset Controls */}
      {unsavedChanges && (
        <div className="bg-yellow-900/20 border border-yellow-700 rounded-lg p-4">
          <div className="flex justify-between items-center">
            <div>
              <h4 className="text-yellow-300 font-medium">⚠️ Unsaved Changes</h4>
              <p className="text-yellow-200 text-sm">You have unsaved changes to price & supply settings</p>
            </div>
            <div className="flex space-x-3">
              <button
                onClick={() => {
                  const config = TierManager.getTierConfig(selectedCollection);
                  setTierConfig(config);
                  setUnsavedChanges(false);
                }}
                className="bg-gray-600 hover:bg-gray-500 text-white px-4 py-2 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={saveChanges}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors"
              >
                💾 Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Base Configuration */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">⚙️ Base Configuration</h3>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <label className="block text-gray-300 text-sm font-medium mb-2">Base Price (SOL)</label>
            <div className="relative">
              <input
                type="number"
                step="0.001"
                min="0"
                value={tierConfig.basePrice}
                onChange={(e) => updateBasePrice(parseFloat(e.target.value) || 0)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
                placeholder="0.15"
              />
              <div className="absolute right-3 top-2 text-gray-400 text-sm">SOL</div>
            </div>
            <p className="text-gray-400 text-xs mt-1">Full price for public tier</p>
          </div>
          
          <div>
            <label className="block text-gray-300 text-sm font-medium mb-2">Total Supply</label>
            <input
              type="number"
              min="1"
              value={tierConfig.totalSupply}
              onChange={(e) => updateTotalSupply(parseInt(e.target.value) || 0)}
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
              placeholder="1000"
            />
            <p className="text-gray-400 text-xs mt-1">Total NFTs in collection</p>
          </div>
        </div>
      </div>

      {/* Tier Pricing Configuration */}
      <div className="space-y-4">
        {/* GTD Tier */}
        <div className="bg-gray-700 rounded-lg p-6">
          <div className="flex items-center space-x-3 mb-4">
            <div className="text-2xl">🏆</div>
            <div>
              <h3 className="text-lg font-semibold text-white">GTD (Guaranteed) Tier</h3>
              <p className="text-gray-400 text-sm">Premium pricing for guaranteed access</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Price (SOL)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={tierConfig.tiers.gtd.price}
                onChange={(e) => updateTierPrice('gtd', parseFloat(e.target.value) || 0)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Discount (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={tierConfig.tiers.gtd.discountPercent}
                onChange={(e) => updateTierDiscount('gtd', parseInt(e.target.value) || 0)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Max Supply</label>
              <input
                type="number"
                min="0"
                value={tierConfig.tiers.gtd.maxSupply}
                onChange={(e) => updateTierSupply('gtd', parseInt(e.target.value) || 0)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Max Per Wallet</label>
              <input
                type="number"
                min="1"
                value={tierConfig.tiers.gtd.maxPerWallet}
                onChange={(e) => updateMaxPerWallet('gtd', parseInt(e.target.value) || 1)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="bg-green-900/20 border border-green-700 rounded-lg p-3">
              <div className="text-green-300 text-sm">Revenue Potential</div>
              <div className="text-green-400 text-xl font-bold">{revenue.gtd.toFixed(3)} SOL</div>
            </div>
            <div className="bg-gray-800 rounded-lg p-3">
              <div className="text-gray-400 text-sm">Current Available</div>
              <div className="text-white text-xl font-bold">{tierConfig.tiers.gtd.currentSupply}</div>
            </div>
          </div>
        </div>

        {/* FCFS Tier */}
        <div className="bg-gray-700 rounded-lg p-6">
          <div className="flex items-center space-x-3 mb-4">
            <div className="text-2xl">⚡</div>
            <div>
              <h3 className="text-lg font-semibold text-white">FCFS (First Come First Serve) Tier</h3>
              <p className="text-gray-400 text-sm">Discounted pricing for early access</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Price (SOL)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={tierConfig.tiers.fcfs.price}
                onChange={(e) => updateTierPrice('fcfs', parseFloat(e.target.value) || 0)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Discount (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={tierConfig.tiers.fcfs.discountPercent}
                onChange={(e) => updateTierDiscount('fcfs', parseInt(e.target.value) || 0)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Max Supply</label>
              <input
                type="number"
                min="0"
                value={tierConfig.tiers.fcfs.maxSupply}
                onChange={(e) => updateTierSupply('fcfs', parseInt(e.target.value) || 0)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Max Per Wallet</label>
              <input
                type="number"
                min="1"
                value={tierConfig.tiers.fcfs.maxPerWallet}
                onChange={(e) => updateMaxPerWallet('fcfs', parseInt(e.target.value) || 1)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-3">
              <div className="text-blue-300 text-sm">Revenue Potential</div>
              <div className="text-blue-400 text-xl font-bold">{revenue.fcfs.toFixed(3)} SOL</div>
            </div>
            <div className="bg-gray-800 rounded-lg p-3">
              <div className="text-gray-400 text-sm">Current Available</div>
              <div className="text-white text-xl font-bold">{tierConfig.tiers.fcfs.currentSupply}</div>
            </div>
          </div>
        </div>

        {/* Public Tier */}
        <div className="bg-gray-700 rounded-lg p-6">
          <div className="flex items-center space-x-3 mb-4">
            <div className="text-2xl">🌍</div>
            <div>
              <h3 className="text-lg font-semibold text-white">Public Tier</h3>
              <p className="text-gray-400 text-sm">Full price for general public</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Price (SOL)</label>
              <div className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-400">
                {tierConfig.basePrice} (Base Price)
              </div>
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Discount (%)</label>
              <div className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-400">
                0 (No Discount)
              </div>
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Max Supply</label>
              <div className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-400">
                {tierConfig.tiers.public.maxSupply} (Auto + Rollover)
              </div>
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Max Per Wallet</label>
              <input
                type="number"
                min="1"
                value={tierConfig.tiers.public.maxPerWallet}
                onChange={(e) => updateMaxPerWallet('public', parseInt(e.target.value) || 1)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="bg-purple-900/20 border border-purple-700 rounded-lg p-3">
              <div className="text-purple-300 text-sm">Revenue Potential</div>
              <div className="text-purple-400 text-xl font-bold">{revenue.public.toFixed(3)} SOL</div>
            </div>
            <div className="bg-gray-800 rounded-lg p-3">
              <div className="text-gray-400 text-sm">Current Available</div>
              <div className="text-white text-xl font-bold">{tierConfig.tiers.public.currentSupply}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Revenue Summary */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">📊 Revenue Analysis</h3>
        
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-green-900/20 border border-green-700 rounded-lg p-4 text-center">
            <div className="text-green-300 text-sm">GTD Revenue</div>
            <div className="text-green-400 text-2xl font-bold">{revenue.gtd.toFixed(2)}</div>
            <div className="text-green-200 text-xs">SOL</div>
          </div>
          <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-4 text-center">
            <div className="text-blue-300 text-sm">FCFS Revenue</div>
            <div className="text-blue-400 text-2xl font-bold">{revenue.fcfs.toFixed(2)}</div>
            <div className="text-blue-200 text-xs">SOL</div>
          </div>
          <div className="bg-purple-900/20 border border-purple-700 rounded-lg p-4 text-center">
            <div className="text-purple-300 text-sm">Public Revenue</div>
            <div className="text-purple-400 text-2xl font-bold">{revenue.public.toFixed(2)}</div>
            <div className="text-purple-200 text-xs">SOL</div>
          </div>
          <div className="bg-yellow-900/20 border border-yellow-700 rounded-lg p-4 text-center">
            <div className="text-yellow-300 text-sm">Total Revenue</div>
            <div className="text-yellow-400 text-2xl font-bold">{revenue.total.toFixed(2)}</div>
            <div className="text-yellow-200 text-xs">SOL</div>
          </div>
        </div>

        <div className="bg-gray-800 rounded-lg p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-gray-400">Revenue Efficiency</span>
            <span className="text-white font-mono">
              {((revenue.total / revenue.potential) * 100).toFixed(1)}%
            </span>
          </div>
          <div className="w-full bg-gray-600 rounded-full h-3">
            <div 
              className="bg-gradient-to-r from-green-500 to-yellow-500 h-3 rounded-full" 
              style={{ width: `${(revenue.total / revenue.potential) * 100}%` }}
            ></div>
          </div>
          <div className="text-gray-400 text-xs mt-1">
            vs. {revenue.potential.toFixed(2)} SOL potential (all at base price)
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <button
          onClick={() => {
            updateTierDiscount('gtd', 10);
            updateTierDiscount('fcfs', 10);
          }}
          className="bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-lg transition-colors"
        >
          💎 10% Discounts
        </button>
        <button
          onClick={() => {
            updateTierDiscount('gtd', 15);
            updateTierDiscount('fcfs', 10);
          }}
          className="bg-green-600 hover:bg-green-700 text-white py-3 px-4 rounded-lg transition-colors"
        >
          🎯 Aggressive Pricing
        </button>
        <button
          onClick={() => {
            updateTierDiscount('gtd', 5);
            updateTierDiscount('fcfs', 5);
          }}
          className="bg-purple-600 hover:bg-purple-700 text-white py-3 px-4 rounded-lg transition-colors"
        >
          💰 Conservative Pricing
        </button>
        <button
          onClick={resetToDefaults}
          className="bg-gray-600 hover:bg-gray-500 text-white py-3 px-4 rounded-lg transition-colors"
        >
          🔄 Reset Defaults
        </button>
      </div>
    </div>
  );
};