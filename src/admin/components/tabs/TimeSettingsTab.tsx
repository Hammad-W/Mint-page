// Time Settings Tab - Configure tier start times and durations
import React, { useState, useEffect } from 'react';
import { COLLECTIONS } from '../../../data/collections';
import TierManager, { CollectionTierConfig } from '../../../config/tierConfig';

export const TimeSettingsTab: React.FC = () => {
  const [selectedCollection, setSelectedCollection] = useState(COLLECTIONS[0]?.id || 'common');
  const [tierConfig, setTierConfig] = useState<CollectionTierConfig>(TierManager.getTierConfig(selectedCollection));
  const [unsavedChanges, setUnsavedChanges] = useState(false);

  useEffect(() => {
    const config = TierManager.getTierConfig(selectedCollection);
    setTierConfig(config);
    setUnsavedChanges(false);
  }, [selectedCollection]);

  const updateTierTime = (tierName: keyof CollectionTierConfig['tiers'], field: 'startTime' | 'duration', value: any) => {
    const updatedConfig = { ...tierConfig };
    
    if (field === 'startTime') {
      updatedConfig.tiers[tierName].startTime = value ? new Date(value) : null;
    } else if (field === 'duration') {
      updatedConfig.tiers[tierName].duration = parseInt(value) || 0;
    }
    
    // Auto-calculate subsequent tier times
    if (tierName === 'gtd' && field === 'startTime' && value) {
      const gtdStart = new Date(value);
      const gtdDuration = updatedConfig.tiers.gtd.duration;
      
      if (gtdDuration > 0) {
        const fcfsStart = new Date(gtdStart.getTime() + gtdDuration * 60 * 1000);
        updatedConfig.tiers.fcfs.startTime = fcfsStart;
        
        const fcfsDuration = updatedConfig.tiers.fcfs.duration;
        if (fcfsDuration > 0) {
          const publicStart = new Date(fcfsStart.getTime() + fcfsDuration * 60 * 1000);
          updatedConfig.tiers.public.startTime = publicStart;
        }
      }
    }
    
    setTierConfig(updatedConfig);
    setUnsavedChanges(true);
  };

  const saveChanges = () => {
    TierManager.saveTierConfig(tierConfig);
    setUnsavedChanges(false);
    
    window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
      detail: { message: `⏰ Time settings saved for ${selectedCollection.toUpperCase()}` }
    }));
  };

  const resetToDefaults = () => {
    if (window.confirm('Reset all time settings to defaults? This will clear any custom times.')) {
      const defaultConfig = TierManager.getTierConfig(selectedCollection);
      setTierConfig(defaultConfig);
      setUnsavedChanges(true);
    }
  };

  const startTierNow = (tierName: keyof CollectionTierConfig['tiers']) => {
    if (window.confirm(`Start ${tierName.toUpperCase()} tier immediately for ${selectedCollection.toUpperCase()}?`)) {
      TierManager.startTier(selectedCollection, tierName);
      
      // Refresh config
      const updatedConfig = TierManager.getTierConfig(selectedCollection);
      setTierConfig(updatedConfig);
      setUnsavedChanges(false);
      
      window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
        detail: { message: `🚀 ${tierName.toUpperCase()} tier started for ${selectedCollection.toUpperCase()}` }
      }));
    }
  };

  const formatDateTime = (date: Date | null) => {
    if (!date) return '';
    return date.toISOString().slice(0, 16); // Format for datetime-local input
  };

  const calculateEndTime = (startTime: Date | null, duration: number) => {
    if (!startTime || duration <= 0) return null;
    return new Date(startTime.getTime() + duration * 60 * 1000);
  };

  const getTierStatus = (tierName: keyof CollectionTierConfig['tiers']) => {
    const tier = tierConfig.tiers[tierName];
    const now = new Date();
    
    if (!tier.startTime) return { status: 'not_scheduled', color: 'gray' };
    
    const endTime = calculateEndTime(tier.startTime, tier.duration);
    
    if (now < tier.startTime) return { status: 'upcoming', color: 'yellow' };
    if (!endTime || now <= endTime) return { status: 'active', color: 'green' };
    return { status: 'ended', color: 'red' };
  };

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
              <p className="text-yellow-200 text-sm">You have unsaved changes to time settings</p>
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

      {/* Tier Time Configuration */}
      <div className="space-y-4">
        {/* GTD Tier */}
        <div className="bg-gray-700 rounded-lg p-6">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center space-x-3">
              <div className="text-2xl">🏆</div>
              <div>
                <h3 className="text-lg font-semibold text-white">GTD (Guaranteed) Tier</h3>
                <p className="text-gray-400 text-sm">First priority minting phase</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className={`px-3 py-1 rounded-full text-xs font-medium ${
                getTierStatus('gtd').color === 'green' ? 'bg-green-900 text-green-300' :
                getTierStatus('gtd').color === 'yellow' ? 'bg-yellow-900 text-yellow-300' :
                getTierStatus('gtd').color === 'red' ? 'bg-red-900 text-red-300' :
                'bg-gray-600 text-gray-300'
              }`}>
                {getTierStatus('gtd').status.replace('_', ' ').toUpperCase()}
              </div>
              <button
                onClick={() => startTierNow('gtd')}
                className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded-lg text-sm transition-colors"
              >
                🚀 Start Now
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Start Time</label>
              <input
                type="datetime-local"
                value={formatDateTime(tierConfig.tiers.gtd.startTime)}
                onChange={(e) => updateTierTime('gtd', 'startTime', e.target.value)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Duration (minutes)</label>
              <input
                type="number"
                min="0"
                value={tierConfig.tiers.gtd.duration}
                onChange={(e) => updateTierTime('gtd', 'duration', e.target.value)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
                placeholder="30"
              />
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">End Time (Calculated)</label>
              <div className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-400">
                {tierConfig.tiers.gtd.startTime && tierConfig.tiers.gtd.duration > 0
                  ? calculateEndTime(tierConfig.tiers.gtd.startTime, tierConfig.tiers.gtd.duration)?.toLocaleString()
                  : 'Set start time and duration'
                }
              </div>
            </div>
          </div>
        </div>

        {/* FCFS Tier */}
        <div className="bg-gray-700 rounded-lg p-6">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center space-x-3">
              <div className="text-2xl">⚡</div>
              <div>
                <h3 className="text-lg font-semibold text-white">FCFS (First Come First Serve) Tier</h3>
                <p className="text-gray-400 text-sm">Second priority minting phase</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className={`px-3 py-1 rounded-full text-xs font-medium ${
                getTierStatus('fcfs').color === 'green' ? 'bg-green-900 text-green-300' :
                getTierStatus('fcfs').color === 'yellow' ? 'bg-yellow-900 text-yellow-300' :
                getTierStatus('fcfs').color === 'red' ? 'bg-red-900 text-red-300' :
                'bg-gray-600 text-gray-300'
              }`}>
                {getTierStatus('fcfs').status.replace('_', ' ').toUpperCase()}
              </div>
              <button
                onClick={() => startTierNow('fcfs')}
                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-lg text-sm transition-colors"
              >
                🚀 Start Now
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Start Time (Auto-calculated)</label>
              <div className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-400">
                {tierConfig.tiers.fcfs.startTime
                  ? tierConfig.tiers.fcfs.startTime.toLocaleString()
                  : 'Set GTD start time first'
                }
              </div>
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Duration (minutes)</label>
              <input
                type="number"
                min="0"
                value={tierConfig.tiers.fcfs.duration}
                onChange={(e) => updateTierTime('fcfs', 'duration', e.target.value)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-blue-500"
                placeholder="30"
              />
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">End Time (Calculated)</label>
              <div className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-400">
                {tierConfig.tiers.fcfs.startTime && tierConfig.tiers.fcfs.duration > 0
                  ? calculateEndTime(tierConfig.tiers.fcfs.startTime, tierConfig.tiers.fcfs.duration)?.toLocaleString()
                  : 'Set duration'
                }
              </div>
            </div>
          </div>
        </div>

        {/* Public Tier */}
        <div className="bg-gray-700 rounded-lg p-6">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center space-x-3">
              <div className="text-2xl">🌍</div>
              <div>
                <h3 className="text-lg font-semibold text-white">Public Tier</h3>
                <p className="text-gray-400 text-sm">Open to all users, runs until sold out</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className={`px-3 py-1 rounded-full text-xs font-medium ${
                getTierStatus('public').color === 'green' ? 'bg-green-900 text-green-300' :
                getTierStatus('public').color === 'yellow' ? 'bg-yellow-900 text-yellow-300' :
                getTierStatus('public').color === 'red' ? 'bg-red-900 text-red-300' :
                'bg-gray-600 text-gray-300'
              }`}>
                {getTierStatus('public').status.replace('_', ' ').toUpperCase()}
              </div>
              <button
                onClick={() => startTierNow('public')}
                className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-1 rounded-lg text-sm transition-colors"
              >
                🚀 Start Now
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Start Time (Auto-calculated)</label>
              <div className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-400">
                {tierConfig.tiers.public.startTime
                  ? tierConfig.tiers.public.startTime.toLocaleString()
                  : 'Set FCFS duration first'
                }
              </div>
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">Duration</label>
              <div className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-400">
                Until Sold Out
              </div>
            </div>
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">End Time</label>
              <div className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-400">
                When supply exhausted
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Timeline Visualization */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">📅 Minting Timeline</h3>
        
        <div className="space-y-4">
          {tierConfig.tiers.gtd.startTime ? (
            <div className="relative">
              {/* Timeline bar */}
              <div className="flex items-center space-x-4">
                <div className="w-24 text-sm text-gray-400">
                  {tierConfig.tiers.gtd.startTime.toLocaleDateString()}
                </div>
                <div className="flex-1 h-8 bg-gray-800 rounded-lg relative overflow-hidden">
                  {/* GTD phase */}
                  <div className="absolute left-0 top-0 h-full bg-green-600 flex items-center justify-center text-white text-sm font-medium"
                       style={{ width: '33.33%' }}>
                    GTD ({tierConfig.tiers.gtd.duration}m)
                  </div>
                  {/* FCFS phase */}
                  <div className="absolute left-1/3 top-0 h-full bg-blue-600 flex items-center justify-center text-white text-sm font-medium"
                       style={{ width: '33.33%' }}>
                    FCFS ({tierConfig.tiers.fcfs.duration}m)
                  </div>
                  {/* Public phase */}
                  <div className="absolute right-0 top-0 h-full bg-purple-600 flex items-center justify-center text-white text-sm font-medium"
                       style={{ width: '33.33%' }}>
                    PUBLIC (∞)
                  </div>
                </div>
                <div className="w-24 text-sm text-gray-400 text-right">
                  Sold Out
                </div>
              </div>
              
              {/* Time markers */}
              <div className="flex items-center space-x-4 mt-2">
                <div className="w-24"></div>
                <div className="flex-1 flex justify-between text-xs text-gray-400">
                  <span>{tierConfig.tiers.gtd.startTime.toLocaleTimeString()}</span>
                  <span>{tierConfig.tiers.fcfs.startTime?.toLocaleTimeString()}</span>
                  <span>{tierConfig.tiers.public.startTime?.toLocaleTimeString()}</span>
                </div>
                <div className="w-24"></div>
              </div>
            </div>
          ) : (
            <div className="text-center text-gray-400 py-8">
              Set GTD start time to see timeline visualization
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <button
          onClick={resetToDefaults}
          className="bg-gray-600 hover:bg-gray-500 text-white py-3 px-4 rounded-lg transition-colors"
        >
          🔄 Reset to Defaults
        </button>
        <button
          onClick={() => {
            const now = new Date();
            now.setMinutes(now.getMinutes() + 5); // Start in 5 minutes
            updateTierTime('gtd', 'startTime', now.toISOString().slice(0, 16));
          }}
          className="bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-lg transition-colors"
        >
          ⏰ Start in 5 Minutes
        </button>
        <button
          onClick={() => {
            const now = new Date();
            now.setHours(now.getHours() + 1); // Start in 1 hour
            updateTierTime('gtd', 'startTime', now.toISOString().slice(0, 16));
          }}
          className="bg-purple-600 hover:bg-purple-700 text-white py-3 px-4 rounded-lg transition-colors"
        >
          🕐 Start in 1 Hour
        </button>
      </div>
    </div>
  );
};