// src/components/PauseStateDemoPanel.tsx - Demo Panel for Testing Pause States
import React, { useState } from 'react';

export const PauseStateDemoPanel: React.FC = () => {
  const [demoMode, setDemoMode] = useState(false);

  if (!demoMode) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <button
          onClick={() => setDemoMode(true)}
          className="bg-gray-800 text-white px-3 py-2 rounded-lg text-sm hover:bg-gray-700 transition-colors"
        >
          🎯 Demo Pause States
        </button>
      </div>
    );
  }

  const setPauseState = (collectionId: string, state: string) => {
    switch (state) {
      case 'emergency':
        localStorage.setItem('vntg_emergency_paused', 'true');
        localStorage.removeItem(`vntg_active_${collectionId}`);
        localStorage.removeItem('vntg_maintenance_mode');
        break;
      case 'maintenance':
        localStorage.setItem('vntg_maintenance_mode', 'true');
        localStorage.removeItem('vntg_emergency_paused');
        localStorage.removeItem(`vntg_active_${collectionId}`);
        break;
      case 'admin':
        localStorage.setItem(`vntg_active_${collectionId}`, 'false');
        localStorage.setItem(`vntg_pause_reason_${collectionId}`, 'Collection paused for testing purposes');
        localStorage.removeItem('vntg_emergency_paused');
        localStorage.removeItem('vntg_maintenance_mode');
        break;
      case 'clear':
        localStorage.removeItem('vntg_emergency_paused');
        localStorage.removeItem('vntg_maintenance_mode');
        localStorage.removeItem(`vntg_active_${collectionId}`);
        localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
        localStorage.removeItem(`vntg_notify_${collectionId}`);
        break;
    }
    
    // Trigger re-render
    window.dispatchEvent(new CustomEvent('admin-emergency-toggle'));
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-gray-900 border border-gray-700 rounded-lg p-4 shadow-xl max-w-sm">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-white font-bold text-sm">Pause State Demo</h3>
        <button
          onClick={() => setDemoMode(false)}
          className="text-gray-400 hover:text-white text-sm"
        >
          ✕
        </button>
      </div>
      
      <div className="space-y-3">
        <p className="text-gray-400 text-xs">Test pause states for collections:</p>
        
        {['common', 'rare', 'epic', 'legendary'].map(collectionId => (
          <div key={collectionId} className="space-y-2">
            <p className="text-white text-xs font-medium capitalize">{collectionId}</p>
            <div className="grid grid-cols-2 gap-1 text-xs">
              <button
                onClick={() => setPauseState(collectionId, 'emergency')}
                className="bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded transition-colors"
              >
                🚨 Emergency
              </button>
              <button
                onClick={() => setPauseState(collectionId, 'maintenance')}
                className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded transition-colors"
              >
                🔧 Maintenance
              </button>
              <button
                onClick={() => setPauseState(collectionId, 'admin')}
                className="bg-orange-600 hover:bg-orange-700 text-white px-2 py-1 rounded transition-colors"
              >
                ⏸️ Admin Pause
              </button>
              <button
                onClick={() => setPauseState(collectionId, 'clear')}
                className="bg-green-600 hover:bg-green-700 text-white px-2 py-1 rounded transition-colors"
              >
                ✅ Clear
              </button>
            </div>
          </div>
        ))}
        
        <div className="pt-2 border-t border-gray-700">
          <button
            onClick={() => {
              ['common', 'rare', 'epic', 'legendary'].forEach(id => setPauseState(id, 'clear'));
            }}
            className="w-full bg-gray-700 hover:bg-gray-600 text-white px-3 py-2 rounded transition-colors text-xs"
          >
            Clear All States
          </button>
        </div>
      </div>
    </div>
  );
};