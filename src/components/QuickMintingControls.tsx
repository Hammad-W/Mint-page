// src/components/QuickMintingControls.tsx - Quick Controls for Enabling/Disabling Minting
import React, { useState, useEffect } from 'react';

interface MintingStatus {
  collectionId: string;
  isActive: boolean;
  isEnabled: boolean;
  currentPhase: string | null;
  pauseReason: string | null;
}

export const QuickMintingControls: React.FC = () => {
  const [mintingStatus, setMintingStatus] = useState<MintingStatus[]>([]);
  const [isEmergencyPaused, setIsEmergencyPaused] = useState(false);

  const collections = ['common', 'rare', 'epic', 'legendary'];

  // Load current status
  const loadStatus = () => {
    const status = collections.map(collectionId => ({
      collectionId,
      isActive: localStorage.getItem(`vntg_active_${collectionId}`) !== 'false',
      isEnabled: localStorage.getItem(`vntg_minting_enabled_${collectionId}`) !== 'false',
      currentPhase: localStorage.getItem(`vntg_current_phase_${collectionId}`),
      pauseReason: localStorage.getItem(`vntg_pause_reason_${collectionId}`)
    }));
    
    setMintingStatus(status);
    setIsEmergencyPaused(localStorage.getItem('vntg_emergency_paused') === 'true');
  };

  useEffect(() => {
    loadStatus();
    // EMERGENCY FIX: Disabled 2-second polling to prevent database overload
    // const interval = setInterval(loadStatus, 2000);
    // return () => clearInterval(interval);
  }, []);

  // Quick enable all minting
  const enableAllMinting = () => {
    console.log('🚀 Quick Enable: Activating all collections...');
    
    collections.forEach(collectionId => {
      // Set both systems for compatibility
      localStorage.setItem(`vntg_active_${collectionId}`, 'true');
      localStorage.setItem(`vntg_minting_enabled_${collectionId}`, 'true');
      
      // Set FCFS phase (matches collections.ts default) - now allows non-whitelisted minting
      localStorage.setItem(`vntg_current_phase_${collectionId}`, 'fcfs');
      localStorage.setItem(`vntg_phase_start_time_${collectionId}`, Date.now().toString());
      
      // Clear pause reasons
      localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
      localStorage.removeItem(`vntg_pause_timestamp_${collectionId}`);
      localStorage.removeItem(`vntg_admin_message_${collectionId}`);
    });
    
    // Clear global pauses
    localStorage.removeItem('vntg_emergency_paused');
    localStorage.removeItem('vntg_emergency_reason');
    localStorage.removeItem('vntg_maintenance_mode');
    
    // Notify components
    window.dispatchEvent(new CustomEvent('admin-emergency-toggle'));
    
    loadStatus();
    alert('✅ All collections enabled! Refresh the page to see changes.');
  };

  // Quick disable all minting
  const disableAllMinting = () => {
    if (!window.confirm('Disable all minting?')) return;
    
    console.log('⏸️ Quick Disable: Pausing all collections...');
    
    collections.forEach(collectionId => {
      localStorage.setItem(`vntg_active_${collectionId}`, 'false');
      localStorage.setItem(`vntg_minting_enabled_${collectionId}`, 'false');
      localStorage.setItem(`vntg_pause_reason_${collectionId}`, `Quick disabled at ${new Date().toLocaleString()}`);
    });
    
    // Notify components
    window.dispatchEvent(new CustomEvent('admin-emergency-toggle'));
    
    loadStatus();
    alert('⏸️ All collections disabled!');
  };

  // Toggle individual collection
  const toggleCollection = (collectionId: string) => {
    const status = mintingStatus.find(s => s.collectionId === collectionId);
    if (!status) return;
    
    const newState = !status.isActive;
    
    localStorage.setItem(`vntg_active_${collectionId}`, newState.toString());
    localStorage.setItem(`vntg_minting_enabled_${collectionId}`, newState.toString());
    
    if (newState) {
      // Enabling
      localStorage.setItem(`vntg_current_phase_${collectionId}`, 'fcfs');
      localStorage.setItem(`vntg_phase_start_time_${collectionId}`, Date.now().toString());
      localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
    } else {
      // Disabling
      localStorage.setItem(`vntg_pause_reason_${collectionId}`, `Manually disabled at ${new Date().toLocaleString()}`);
    }
    
    window.dispatchEvent(new CustomEvent('admin-emergency-toggle'));
    loadStatus();
  };

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-6 mb-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold text-white">🎛️ Quick Minting Controls</h2>
        <div className="flex space-x-3">
          <button
            onClick={enableAllMinting}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-semibold"
          >
            🚀 Enable All Minting
          </button>
          <button
            onClick={disableAllMinting}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-semibold"
          >
            ⏸️ Disable All
          </button>
        </div>
      </div>

      {/* Emergency Status */}
      {isEmergencyPaused && (
        <div className="bg-red-900 border border-red-700 rounded p-3 mb-4">
          <p className="text-red-300 font-bold">🚨 Emergency Pause Active</p>
          <p className="text-red-200 text-sm">All minting is currently stopped</p>
        </div>
      )}

      {/* Collections Status Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {mintingStatus.map((status) => (
          <div 
            key={status.collectionId}
            className={`p-4 rounded-lg border-2 ${
              status.isActive && status.isEnabled 
                ? 'bg-green-900 border-green-500' 
                : 'bg-red-900 border-red-500'
            }`}
          >
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-white font-bold capitalize">{status.collectionId}</h3>
              <span className={`px-2 py-1 rounded text-xs font-medium ${
                status.isActive && status.isEnabled
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}>
                {status.isActive && status.isEnabled ? 'Active' : 'Paused'}
              </span>
            </div>

            {/* Status Details */}
            <div className="space-y-1 text-xs mb-3">
              <p className={status.isActive ? 'text-green-300' : 'text-red-300'}>
                Old System: {status.isActive ? '✅' : '❌'}
              </p>
              <p className={status.isEnabled ? 'text-green-300' : 'text-red-300'}>
                New System: {status.isEnabled ? '✅' : '❌'}
              </p>
              {status.currentPhase && (
                <p className="text-blue-300">Phase: {status.currentPhase.toUpperCase()}</p>
              )}
              {status.pauseReason && (
                <p className="text-red-300 text-xs">{status.pauseReason}</p>
              )}
            </div>

            {/* Toggle Button */}
            <button
              onClick={() => toggleCollection(status.collectionId)}
              className={`w-full py-2 px-3 rounded font-medium text-sm ${
                status.isActive && status.isEnabled
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-green-600 hover:bg-green-700 text-white'
              }`}
            >
              {status.isActive && status.isEnabled ? 'Disable' : 'Enable'}
            </button>
          </div>
        ))}
      </div>

      {/* Help Text */}
      <div className="mt-4 p-3 bg-blue-900 border border-blue-700 rounded">
        <p className="text-blue-300 text-sm">
          <strong>Quick Fix:</strong> If users see "minting is paused" errors, click "🚀 Enable All Minting" 
          to activate all collections in FCFS phase. This sets both storage systems and clears all pause reasons.
        </p>
      </div>
    </div>
  );
};