// Pause Controls Tab - Emergency pause/resume controls for all collections
import React, { useState, useEffect } from 'react';
import { COLLECTIONS } from '../../../data/collections';
import TierManager, { CollectionTierConfig } from '../../../config/tierConfig';

interface CollectionControlState {
  id: string;
  name: string;
  currentTier: string;
  isActive: boolean;
  isPaused: boolean;
  canResume: boolean;
  lastAction: string;
  lastActionTime: number;
}

export const PauseControlsTab: React.FC = () => {
  const [collectionStates, setCollectionStates] = useState<CollectionControlState[]>([]);
  const [globalPaused, setGlobalPaused] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'pause' | 'resume' | 'global_pause' | 'global_resume' | 'emergency_stop';
    target?: string;
  } | null>(null);
  const [emergencyMode, setEmergencyMode] = useState(false);

  useEffect(() => {
    loadCollectionStates();
    // EMERGENCY FIX: Disabled 5-second polling to prevent database overload
    // const interval = setInterval(loadCollectionStates, 5000);
    return () => {
      // clearInterval(interval); // Commented out since interval is not defined
    };
  }, []);

  const loadCollectionStates = () => {
    const states: CollectionControlState[] = COLLECTIONS.map(collection => {
      const tierConfig = TierManager.getTierConfig(collection.id);
      const currentTier = TierManager.getCurrentTier(collection.id);
      
      return {
        id: collection.id,
        name: collection.name,
        currentTier: currentTier?.displayName || 'Not Started',
        isActive: !!currentTier && !tierConfig.emergencyPaused,
        isPaused: tierConfig.emergencyPaused,
        canResume: tierConfig.emergencyPaused,
        lastAction: tierConfig.emergencyPaused ? 'Paused' : (currentTier ? 'Active' : 'Inactive'),
        lastActionTime: tierConfig.lastUpdated || Date.now()
      };
    });

    setCollectionStates(states);
    
    // Check if all collections are paused (global pause state)
    const allPaused = states.every(state => state.isPaused || !state.isActive);
    setGlobalPaused(allPaused && states.some(state => state.isPaused));
  };

  const pauseCollection = (collectionId: string) => {
    TierManager.pauseCollection(collectionId);
    loadCollectionStates();
    
    window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
      detail: { message: `⏸️ ${collectionId.toUpperCase()} collection paused` }
    }));
  };

  const resumeCollection = (collectionId: string) => {
    TierManager.resumeCollection(collectionId);
    loadCollectionStates();
    
    window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
      detail: { message: `▶️ ${collectionId.toUpperCase()} collection resumed` }
    }));
  };

  const pauseAllCollections = () => {
    COLLECTIONS.forEach(collection => {
      TierManager.pauseCollection(collection.id);
    });
    loadCollectionStates();
    setGlobalPaused(true);
    
    window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
      detail: { message: '🛑 ALL collections paused globally' }
    }));
  };

  const resumeAllCollections = () => {
    COLLECTIONS.forEach(collection => {
      TierManager.resumeCollection(collection.id);
    });
    loadCollectionStates();
    setGlobalPaused(false);
    
    window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
      detail: { message: '🟢 ALL collections resumed globally' }
    }));
  };

  const emergencyStop = () => {
    setEmergencyMode(true);
    pauseAllCollections();
    
    // Store emergency stop timestamp
    localStorage.setItem('vntg-emergency-stop', Date.now().toString());
    
    window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
      detail: { message: '🚨 EMERGENCY STOP ACTIVATED - All minting halted' }
    }));
  };

  const clearEmergencyMode = () => {
    if (window.confirm('Clear emergency mode? This will NOT automatically resume collections.')) {
      setEmergencyMode(false);
      localStorage.removeItem('vntg-emergency-stop');
      
      window.dispatchEvent(new CustomEvent('vntg-admin-notification', {
        detail: { message: '✅ Emergency mode cleared' }
      }));
    }
  };

  const executeConfirmedAction = () => {
    if (!confirmAction) return;

    switch (confirmAction.type) {
      case 'pause':
        if (confirmAction.target) pauseCollection(confirmAction.target);
        break;
      case 'resume':
        if (confirmAction.target) resumeCollection(confirmAction.target);
        break;
      case 'global_pause':
        pauseAllCollections();
        break;
      case 'global_resume':
        resumeAllCollections();
        break;
      case 'emergency_stop':
        emergencyStop();
        break;
    }

    setConfirmAction(null);
  };

  const getStatusIcon = (state: CollectionControlState) => {
    if (state.isPaused) return '⏸️';
    if (state.isActive) return '🟢';
    return '⚪';
  };

  const getStatusText = (state: CollectionControlState) => {
    if (state.isPaused) return 'PAUSED';
    if (state.isActive) return 'ACTIVE';
    return 'INACTIVE';
  };

  const getStatusColor = (state: CollectionControlState) => {
    if (state.isPaused) return 'bg-yellow-900 text-yellow-300';
    if (state.isActive) return 'bg-green-900 text-green-300';
    return 'bg-gray-600 text-gray-300';
  };

  // Check for emergency mode on load
  useEffect(() => {
    const emergencyStop = localStorage.getItem('vntg-emergency-stop');
    if (emergencyStop) {
      const stopTime = parseInt(emergencyStop);
      const timeSinceStop = Date.now() - stopTime;
      // Consider emergency mode active for up to 24 hours
      if (timeSinceStop < 24 * 60 * 60 * 1000) {
        setEmergencyMode(true);
      } else {
        localStorage.removeItem('vntg-emergency-stop');
      }
    }
  }, []);

  return (
    <div className="space-y-6">
      {/* Emergency Mode Alert */}
      {emergencyMode && (
        <div className="bg-red-900/50 border-2 border-red-500 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="text-3xl animate-pulse">🚨</div>
              <div>
                <h3 className="text-xl font-bold text-red-300">EMERGENCY MODE ACTIVE</h3>
                <p className="text-red-200">All minting operations have been halted for safety</p>
              </div>
            </div>
            <button
              onClick={clearEmergencyMode}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors"
            >
              Clear Emergency Mode
            </button>
          </div>
        </div>
      )}

      {/* Global Controls */}
      <div className="bg-gray-700 rounded-lg p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="text-2xl">🎛️</div>
            <div>
              <h3 className="text-lg font-semibold text-white">Global Controls</h3>
              <p className="text-gray-400 text-sm">Manage all collections simultaneously</p>
            </div>
          </div>
          <div className={`px-4 py-2 rounded-lg font-medium ${
            globalPaused ? 'bg-yellow-900 text-yellow-300' : 'bg-green-900 text-green-300'
          }`}>
            {globalPaused ? '⏸️ GLOBALLY PAUSED' : '🟢 GLOBALLY ACTIVE'}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => setConfirmAction({ type: 'global_pause' })}
            disabled={globalPaused}
            className="bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 text-white py-3 px-4 rounded-lg transition-colors"
          >
            ⏸️ Pause All Collections
          </button>
          <button
            onClick={() => setConfirmAction({ type: 'global_resume' })}
            disabled={!globalPaused}
            className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white py-3 px-4 rounded-lg transition-colors"
          >
            ▶️ Resume All Collections
          </button>
          <button
            onClick={() => setConfirmAction({ type: 'emergency_stop' })}
            className="bg-red-600 hover:bg-red-700 text-white py-3 px-4 rounded-lg transition-colors border-2 border-red-400"
          >
            🚨 EMERGENCY STOP
          </button>
        </div>
      </div>

      {/* Individual Collection Controls */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-6">🎯 Individual Collection Controls</h3>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {collectionStates.map((state) => (
            <div key={state.id} className="bg-gray-800 rounded-lg p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="text-2xl">{getStatusIcon(state)}</div>
                  <div>
                    <h4 className="text-white font-semibold capitalize">{state.id}</h4>
                    <p className="text-gray-400 text-sm">{state.name}</p>
                  </div>
                </div>
                <div className={`px-3 py-1 rounded-lg text-sm font-medium ${getStatusColor(state)}`}>
                  {getStatusText(state)}
                </div>
              </div>

              <div className="space-y-3 mb-4">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Current Tier:</span>
                  <span className="text-white">{state.currentTier}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Last Action:</span>
                  <span className="text-gray-300">{state.lastAction}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Last Updated:</span>
                  <span className="text-gray-300">
                    {new Date(state.lastActionTime).toLocaleTimeString()}
                  </span>
                </div>
              </div>

              <div className="flex space-x-2">
                {!state.isPaused ? (
                  <button
                    onClick={() => setConfirmAction({ type: 'pause', target: state.id })}
                    disabled={!state.isActive}
                    className="flex-1 bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 text-white py-2 px-3 rounded-lg transition-colors text-sm"
                  >
                    ⏸️ Pause
                  </button>
                ) : (
                  <button
                    onClick={() => setConfirmAction({ type: 'resume', target: state.id })}
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2 px-3 rounded-lg transition-colors text-sm"
                  >
                    ▶️ Resume
                  </button>
                )}
                <button
                  onClick={() => window.dispatchEvent(new CustomEvent('vntg-navigate-tab', { detail: 'time-settings' }))}
                  className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-3 rounded-lg transition-colors text-sm"
                >
                  ⚙️
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* System Status */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">🔍 System Status</h3>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div>
            <h4 className="text-white font-medium mb-2">Active Collections</h4>
            <div className="text-3xl font-bold text-green-400">
              {collectionStates.filter(s => s.isActive).length}
            </div>
            <div className="text-gray-400 text-sm">Currently minting</div>
          </div>
          
          <div>
            <h4 className="text-white font-medium mb-2">Paused Collections</h4>
            <div className="text-3xl font-bold text-yellow-400">
              {collectionStates.filter(s => s.isPaused).length}
            </div>
            <div className="text-gray-400 text-sm">Temporarily halted</div>
          </div>
          
          <div>
            <h4 className="text-white font-medium mb-2">Inactive Collections</h4>
            <div className="text-3xl font-bold text-gray-400">
              {collectionStates.filter(s => !s.isActive && !s.isPaused).length}
            </div>
            <div className="text-gray-400 text-sm">Not yet started</div>
          </div>
        </div>
      </div>

      {/* Action History */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">📋 Recent Actions</h3>
        
        <div className="space-y-3">
          {collectionStates.slice(0, 5).map((state, index) => (
            <div key={index} className="flex items-center justify-between p-3 bg-gray-600 rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="text-lg">{getStatusIcon(state)}</div>
                <div>
                  <div className="text-white font-medium capitalize">{state.id} - {state.lastAction}</div>
                  <div className="text-gray-400 text-sm">Current tier: {state.currentTier}</div>
                </div>
              </div>
              <div className="text-gray-400 text-sm">
                {new Date(state.lastActionTime).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4">
            <h4 className="text-lg font-semibold text-white mb-4">Confirm Action</h4>
            
            <div className="mb-6">
              {confirmAction.type === 'pause' && (
                <p className="text-gray-300">
                  Pause minting for <strong>{confirmAction.target?.toUpperCase()}</strong> collection?
                </p>
              )}
              {confirmAction.type === 'resume' && (
                <p className="text-gray-300">
                  Resume minting for <strong>{confirmAction.target?.toUpperCase()}</strong> collection?
                </p>
              )}
              {confirmAction.type === 'global_pause' && (
                <p className="text-gray-300">
                  Pause minting for <strong>ALL COLLECTIONS</strong>? This will stop all active minting immediately.
                </p>
              )}
              {confirmAction.type === 'global_resume' && (
                <p className="text-gray-300">
                  Resume minting for <strong>ALL COLLECTIONS</strong>? This will restart all previously active tiers.
                </p>
              )}
              {confirmAction.type === 'emergency_stop' && (
                <div className="text-red-300">
                  <p className="font-semibold mb-2">⚠️ EMERGENCY STOP</p>
                  <p>This will immediately halt ALL minting operations across ALL collections and activate emergency mode. Use only in critical situations.</p>
                </div>
              )}
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => setConfirmAction(null)}
                className="flex-1 bg-gray-600 hover:bg-gray-500 text-white py-2 px-4 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={executeConfirmedAction}
                className={`flex-1 py-2 px-4 rounded-lg transition-colors text-white ${
                  confirmAction.type === 'emergency_stop' 
                    ? 'bg-red-600 hover:bg-red-700' 
                    : confirmAction.type.includes('pause')
                    ? 'bg-yellow-600 hover:bg-yellow-700'
                    : 'bg-green-600 hover:bg-green-700'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};