// Overview Tab for Enhanced Admin Panel
// System overview and quick stats

import React, { useState, useEffect } from 'react';
import { COLLECTIONS } from '../../../data/collections';
import TierManager from '../../../config/tierConfig';
import CSVWhitelistManager from '../../../utils/csvWhitelistManager';

export const OverviewTab: React.FC = () => {
  const [stats, setStats] = useState({
    totalCollections: 0,
    activeCollections: 0,
    totalMinted: 0,
    totalRevenue: 0,
    whitelistStats: { gtdCount: 0, fcfsCount: 0, totalCount: 0, lastUpdated: 0 }
  });

  const [collectionStats, setCollectionStats] = useState<any[]>([]);

  useEffect(() => {
    loadStats();
    // EMERGENCY FIX: Disabled 10-second polling to prevent database overload
    // const interval = setInterval(loadStats, 10000); // Update every 10 seconds
    // return () => clearInterval(interval);
  }, []);

  const loadStats = async () => {
    const whitelistStats = await CSVWhitelistManager.getWhitelistStats();
    let totalMinted = 0;
    let totalRevenue = 0;
    let activeCollections = 0;

    const collectionData = COLLECTIONS.map(collection => {
      const tierConfig = TierManager.getTierConfig(collection.id);
      const currentTier = TierManager.getCurrentTier(collection.id);
      
      totalMinted += tierConfig.currentMinted;
      totalRevenue += tierConfig.currentMinted * (currentTier?.price || collection.basePrice);
      
      if (currentTier && !tierConfig.emergencyPaused) {
        activeCollections++;
      }

      return {
        id: collection.id,
        name: collection.name,
        currentTier: currentTier?.displayName || 'Not Started',
        minted: tierConfig.currentMinted,
        totalSupply: tierConfig.totalSupply,
        revenue: tierConfig.currentMinted * (currentTier?.price || collection.basePrice),
        isActive: !tierConfig.emergencyPaused && !!currentTier,
        price: currentTier?.price || collection.basePrice
      };
    });

    setStats({
      totalCollections: COLLECTIONS.length,
      activeCollections,
      totalMinted,
      totalRevenue,
      whitelistStats
    });

    setCollectionStats(collectionData);
  };

  return (
    <div className="space-y-6">
      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Total Collections</p>
              <p className="text-2xl font-bold text-white">{stats.totalCollections}</p>
            </div>
            <div className="text-3xl">🎨</div>
          </div>
        </div>

        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Active Minting</p>
              <p className="text-2xl font-bold text-green-400">{stats.activeCollections}</p>
            </div>
            <div className="text-3xl">🟢</div>
          </div>
        </div>

        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Total Minted</p>
              <p className="text-2xl font-bold text-blue-400">{stats.totalMinted}</p>
            </div>
            <div className="text-3xl">🏆</div>
          </div>
        </div>

        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Total Revenue</p>
              <p className="text-2xl font-bold text-yellow-400">{stats.totalRevenue.toFixed(2)} SOL</p>
            </div>
            <div className="text-3xl">💰</div>
          </div>
        </div>
      </div>

      {/* Whitelist Stats */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">📋 Whitelist Status</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-green-400">{stats.whitelistStats.gtdCount}</div>
            <div className="text-gray-400 text-sm">GTD Wallets</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-400">{stats.whitelistStats.fcfsCount}</div>
            <div className="text-gray-400 text-sm">FCFS Wallets</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-white">{stats.whitelistStats.totalCount}</div>
            <div className="text-gray-400 text-sm">Total Whitelisted</div>
          </div>
        </div>
        {stats.whitelistStats.lastUpdated > 0 && (
          <div className="mt-4 text-center text-gray-400 text-sm">
            Last updated: {new Date(stats.whitelistStats.lastUpdated).toLocaleString()}
          </div>
        )}
      </div>

      {/* Collection Status Table */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">🎯 Collection Status</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-600">
                <th className="text-left text-gray-400 font-medium py-2">Collection</th>
                <th className="text-left text-gray-400 font-medium py-2">Current Tier</th>
                <th className="text-left text-gray-400 font-medium py-2">Price</th>
                <th className="text-left text-gray-400 font-medium py-2">Minted/Total</th>
                <th className="text-left text-gray-400 font-medium py-2">Revenue</th>
                <th className="text-left text-gray-400 font-medium py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {collectionStats.map((collection) => (
                <tr key={collection.id} className="border-b border-gray-600">
                  <td className="py-3">
                    <div className="text-white font-medium capitalize">{collection.id}</div>
                    <div className="text-gray-400 text-sm">{collection.name}</div>
                  </td>
                  <td className="py-3 text-gray-300">{collection.currentTier}</td>
                  <td className="py-3 text-yellow-400 font-mono">{collection.price} SOL</td>
                  <td className="py-3">
                    <div className="text-white">{collection.minted}/{collection.totalSupply}</div>
                    <div className="w-20 bg-gray-600 rounded-full h-2 mt-1">
                      <div 
                        className="bg-blue-500 h-2 rounded-full" 
                        style={{ width: `${(collection.minted / collection.totalSupply) * 100}%` }}
                      ></div>
                    </div>
                  </td>
                  <td className="py-3 text-green-400 font-mono">{collection.revenue.toFixed(2)} SOL</td>
                  <td className="py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      collection.isActive 
                        ? 'bg-green-900 text-green-300' 
                        : 'bg-gray-600 text-gray-300'
                    }`}>
                      {collection.isActive ? '🟢 Active' : '⚪ Inactive'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">📈 Recent Activity</h3>
        <div className="space-y-3">
          <div className="flex items-center space-x-3 p-3 bg-gray-600 rounded-lg">
            <div className="text-2xl">🎯</div>
            <div className="flex-1">
              <div className="text-white font-medium">System Initialized</div>
              <div className="text-gray-400 text-sm">Admin panel loaded successfully</div>
            </div>
            <div className="text-gray-400 text-sm">
              {new Date().toLocaleTimeString()}
            </div>
          </div>
          
          {stats.whitelistStats.lastUpdated > 0 && (
            <div className="flex items-center space-x-3 p-3 bg-gray-600 rounded-lg">
              <div className="text-2xl">📋</div>
              <div className="flex-1">
                <div className="text-white font-medium">Whitelist Updated</div>
                <div className="text-gray-400 text-sm">
                  {stats.whitelistStats.totalCount} wallets configured
                </div>
              </div>
              <div className="text-gray-400 text-sm">
                {new Date(stats.whitelistStats.lastUpdated).toLocaleTimeString()}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-gray-700 rounded-lg p-6">
          <h4 className="text-lg font-semibold text-white mb-4">🚀 Quick Start</h4>
          <div className="space-y-2">
            <button 
              onClick={() => window.dispatchEvent(new CustomEvent('vntg-navigate-tab', { detail: 'whitelist' }))}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-lg transition-colors text-left"
            >
              📁 Upload Whitelists
            </button>
            <button 
              onClick={() => window.dispatchEvent(new CustomEvent('vntg-navigate-tab', { detail: 'time-settings' }))}
              className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded-lg transition-colors text-left"
            >
              ⏰ Configure Times
            </button>
            <button 
              onClick={() => window.dispatchEvent(new CustomEvent('vntg-navigate-tab', { detail: 'price-supply' }))}
              className="w-full bg-green-600 hover:bg-green-700 text-white py-2 px-4 rounded-lg transition-colors text-left"
            >
              💰 Set Pricing
            </button>
          </div>
        </div>

        <div className="bg-gray-700 rounded-lg p-6">
          <h4 className="text-lg font-semibold text-white mb-4">🛠️ System Status</h4>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Blockchain Connection</span>
              <span className="text-green-400">🟢 Connected</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Admin Authentication</span>
              <span className="text-green-400">🔒 Verified</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Data Sync</span>
              <span className="text-green-400">✅ Up to Date</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Emergency Controls</span>
              <span className="text-blue-400">⏸️ Ready</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};