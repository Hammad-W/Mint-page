// Debug tool to check and fix minting state
import React, { useState, useEffect } from 'react';
import { COLLECTIONS } from '../data/collections';

interface CollectionState {
  id: string;
  name: string;
  isActiveOld: boolean;
  isActiveNew: boolean;
  currentPhase: string | null;
  pauseReason: string | null;
  emergencyPaused: boolean;
}

export const MintingDebugger: React.FC = () => {
  const [collectionStates, setCollectionStates] = useState<CollectionState[]>([]);
  const [emergencyPaused, setEmergencyPaused] = useState(false);

  const loadStates = () => {
    const states = COLLECTIONS.map(collection => ({
      id: collection.id,
      name: collection.name,
      isActiveOld: localStorage.getItem(`vntg_active_${collection.id}`) === 'true',
      isActiveNew: localStorage.getItem(`vntg_minting_enabled_${collection.id}`) !== 'false',
      currentPhase: localStorage.getItem(`vntg_current_phase_${collection.id}`),
      pauseReason: localStorage.getItem(`vntg_pause_reason_${collection.id}`),
      emergencyPaused: localStorage.getItem('vntg_emergency_paused') === 'true'
    }));
    setCollectionStates(states);
    setEmergencyPaused(localStorage.getItem('vntg_emergency_paused') === 'true');
  };

  useEffect(() => {
    loadStates();
  }, []);

  const fixAllCollections = () => {
    console.log('🔧 Fixing all collections...');
    
    // Clear emergency pause
    localStorage.removeItem('vntg_emergency_paused');
    
    COLLECTIONS.forEach(collection => {
      // Enable collection in both systems
      localStorage.setItem(`vntg_active_${collection.id}`, 'true');
      localStorage.setItem(`vntg_minting_enabled_${collection.id}`, 'true');
      
      // Set PUBLIC phase
      localStorage.setItem(`vntg_current_phase_${collection.id}`, 'public');
      localStorage.setItem(`vntg_phase_start_time_${collection.id}`, Date.now().toString());
      
      // Clear pause reasons
      localStorage.removeItem(`vntg_pause_reason_${collection.id}`);
      localStorage.removeItem(`vntg_pause_timestamp_${collection.id}`);
      
      console.log(`✅ Fixed ${collection.name}`);
    });
    
    loadStates();
    alert('✅ All collections fixed! Users should now be able to mint.');
  };

  const fixSingleCollection = (collectionId: string) => {
    console.log(`🔧 Fixing ${collectionId}...`);
    
    // Enable collection in both systems
    localStorage.setItem(`vntg_active_${collectionId}`, 'true');
    localStorage.setItem(`vntg_minting_enabled_${collectionId}`, 'true');
    
    // Set PUBLIC phase
    localStorage.setItem(`vntg_current_phase_${collectionId}`, 'public');
    localStorage.setItem(`vntg_phase_start_time_${collectionId}`, Date.now().toString());
    
    // Clear pause reasons
    localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
    localStorage.removeItem(`vntg_pause_timestamp_${collectionId}`);
    
    loadStates();
    console.log(`✅ Fixed ${collectionId}`);
  };

  const pauseCollection = (collectionId: string) => {
    localStorage.setItem(`vntg_active_${collectionId}`, 'false');
    localStorage.setItem(`vntg_minting_enabled_${collectionId}`, 'false');
    localStorage.setItem(`vntg_pause_reason_${collectionId}`, `Paused by admin at ${new Date().toLocaleString()}`);
    loadStates();
  };

  const clearEmergencyPause = () => {
    localStorage.removeItem('vntg_emergency_paused');
    localStorage.removeItem('vntg_emergency_reason');
    loadStates();
  };

  return (
    <div className="p-6 bg-gray-100 min-h-screen">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">🔧 Minting Debug Tool</h1>
        
        {/* Global Emergency Status */}
        <div className={`p-4 rounded-lg mb-6 ${emergencyPaused ? 'bg-red-100 border border-red-300' : 'bg-green-100 border border-green-300'}`}>
          <h2 className="font-bold text-lg mb-2">
            {emergencyPaused ? '🚨 Emergency Pause Active' : '✅ No Emergency Pause'}
          </h2>
          {emergencyPaused && (
            <button
              onClick={clearEmergencyPause}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded"
            >
              Clear Emergency Pause
            </button>
          )}
        </div>

        {/* Quick Fix Button */}
        <div className="mb-6">
          <button
            onClick={fixAllCollections}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold text-lg"
          >
            🚀 FIX ALL COLLECTIONS (Enable + Set PUBLIC Phase)
          </button>
        </div>

        {/* Collection States */}
        <div className="grid gap-4">
          {collectionStates.map(state => (
            <div key={state.id} className="bg-white rounded-lg p-4 shadow">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-lg">{state.name}</h3>
                  <div className="text-sm text-gray-600 space-y-1">
                    <p>
                      <span className="font-medium">Old System (vntg_active):</span> 
                      <span className={state.isActiveOld ? 'text-green-600 ml-2' : 'text-red-600 ml-2'}>
                        {state.isActiveOld ? '✅ Active' : '❌ Inactive'}
                      </span>
                    </p>
                    <p>
                      <span className="font-medium">New System (vntg_minting_enabled):</span>
                      <span className={state.isActiveNew ? 'text-green-600 ml-2' : 'text-red-600 ml-2'}>
                        {state.isActiveNew ? '✅ Enabled' : '❌ Disabled'}
                      </span>
                    </p>
                    <p>
                      <span className="font-medium">Current Phase:</span>
                      <span className={state.currentPhase ? 'text-green-600 ml-2' : 'text-red-600 ml-2'}>
                        {state.currentPhase ? `✅ ${state.currentPhase.toUpperCase()}` : '❌ No Phase Set'}
                      </span>
                    </p>
                    {state.pauseReason && (
                      <p>
                        <span className="font-medium">Pause Reason:</span>
                        <span className="text-orange-600 ml-2">{state.pauseReason}</span>
                      </p>
                    )}
                  </div>
                </div>
                
                <div className="space-x-2">
                  <button
                    onClick={() => fixSingleCollection(state.id)}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm"
                  >
                    Fix This
                  </button>
                  <button
                    onClick={() => pauseCollection(state.id)}
                    className="bg-orange-600 hover:bg-orange-700 text-white px-3 py-1 rounded text-sm"
                  >
                    Pause
                  </button>
                </div>
              </div>
              
              {/* Status Summary */}
              <div className="mt-3 p-2 rounded text-sm">
                {!state.isActiveOld || !state.isActiveNew ? (
                  <div className="text-red-700 bg-red-50 p-2 rounded">
                    ❌ Users will see: "Collection minting is currently paused"
                  </div>
                ) : !state.currentPhase ? (
                  <div className="text-yellow-700 bg-yellow-50 p-2 rounded">
                    ⚠️ Users will see: "No active minting phase. Please wait for minting to begin."
                  </div>
                ) : (
                  <div className="text-green-700 bg-green-50 p-2 rounded">
                    ✅ Users can mint in {state.currentPhase.toUpperCase()} phase
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Instructions */}
        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="font-bold text-blue-900 mb-2">📖 How It Works</h3>
          <div className="text-blue-800 text-sm space-y-1">
            <p>• <strong>Old System:</strong> Uses `vntg_active_{'{collection_id}'}` = 'true'</p>
            <p>• <strong>New System:</strong> Uses `vntg_minting_enabled_{'{collection_id}'}` ≠ 'false'</p>
            <p>• <strong>Phase Required:</strong> Must have `vntg_current_phase_{'{collection_id}'}` set</p>
            <p>• <strong>Both systems must be enabled AND phase must be set for users to mint</strong></p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MintingDebugger;