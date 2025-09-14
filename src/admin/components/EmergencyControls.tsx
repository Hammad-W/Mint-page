// Emergency Controls - Platform-wide pause/resume and collection controls
import React, { useState, useEffect } from 'react';
import { CANDY_MACHINE_CONFIGS, CollectionType } from '../../config/candy-machines';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { supabase } from '../../lib/supabase';
import { useApp } from '../../contexts/AppProvider';

interface EmergencyState {
  isPlatformPaused: boolean;
  pausedCollections: CollectionType[];
  pausedPhases: Record<CollectionType, string[]>;
  emergencyMessage: string;
  lastEmergencyAction: string;
  emergencyHistory: EmergencyAction[];
}

interface EmergencyAction {
  timestamp: number;
  action: 'platform_pause' | 'platform_resume' | 'collection_pause' | 'collection_resume' | 'phase_pause' | 'phase_resume';
  target?: CollectionType | string;
  reason: string;
  adminId: string;
}

export const EmergencyControls: React.FC = () => {
  const { checkPermission, logSecurityEvent, adminWallet } = useAdminAuth();
  const { addToast } = useApp();
  
  const [emergencyState, setEmergencyState] = useState<EmergencyState>({
    isPlatformPaused: false,
    pausedCollections: [],
    pausedPhases: {} as Record<CollectionType, string[]>,
    emergencyMessage: '',
    lastEmergencyAction: '',
    emergencyHistory: []
  });
  
  const [isLoading, setIsLoading] = useState(true);
  const [showConfirmDialog, setShowConfirmDialog] = useState<{
    action: string;
    target?: string;
    callback: () => void;
  } | null>(null);

  // Load emergency state from Supabase
  const loadEmergencyState = async () => {
    try {
      // Get collection configs from Supabase
      const { data: collections, error: collectionsError } = await supabase
        .from('collection_config')
        .select('collection_name, current_phase, paused, base_price_sol, whitelist_price_sol');

      if (collectionsError) {
        console.error('Error fetching collections:', collectionsError);
        throw collectionsError;
      }

      // Parse pause state from Supabase data
      const pausedCollections: CollectionType[] = (collections || [])
        .filter((col: any) => col.paused)
        .map((col: any) => col.collection_name as CollectionType)
        .filter((id: string) => ['common', 'rare', 'epic', 'legendary'].includes(id));
      
      // Get platform emergency status (stored in a settings table or localStorage fallback)
      const { data: platformSettings, error: settingsError } = await supabase
        .from('platform_settings')
        .select('setting_key, setting_value')
        .in('setting_key', ['emergency_paused', 'emergency_message', 'last_emergency_action']);

      let isPlatformPaused = false;
      let emergencyMessage = '';
      let lastEmergencyAction = '';

      if (!settingsError && platformSettings) {
        const pausedSetting = platformSettings.find((s: any) => s.setting_key === 'emergency_paused');
        const messageSetting = platformSettings.find((s: any) => s.setting_key === 'emergency_message');
        const actionSetting = platformSettings.find((s: any) => s.setting_key === 'last_emergency_action');
        
        isPlatformPaused = pausedSetting?.setting_value === 'true';
        emergencyMessage = messageSetting?.setting_value || '';
        lastEmergencyAction = actionSetting?.setting_value || '';
      }

      setEmergencyState({
        isPlatformPaused,
        pausedCollections,
        pausedPhases: {} as Record<CollectionType, string[]>, // Phases not implemented yet
        emergencyMessage,
        lastEmergencyAction,
        emergencyHistory: [] // Could be added later
      });
    } catch (error) {
      console.error('Failed to load emergency state from Supabase:', error);
      // Fallback to localStorage
      const isPlatformPaused = localStorage.getItem('vntg_emergency_paused') === 'true';
      const emergencyMessage = localStorage.getItem('vntg_emergency_message') || '';
      const lastEmergencyAction = localStorage.getItem('vntg_last_emergency_action') || '';
      
      // Check individual collections from localStorage
      const pausedCollections: CollectionType[] = [];
      (['common', 'rare', 'epic', 'legendary'] as CollectionType[]).forEach(collectionId => {
        if (localStorage.getItem(`vntg_paused_${collectionId}`) === 'true') {
          pausedCollections.push(collectionId);
        }
      });
      
      setEmergencyState({
        isPlatformPaused,
        pausedCollections,
        pausedPhases: {} as Record<CollectionType, string[]>,
        emergencyMessage,
        lastEmergencyAction,
        emergencyHistory: []
      });
    }
  };

  // Execute emergency action with Supabase
  const executeEmergencyAction = async (action: EmergencyAction) => {
    if (!checkPermission('manage', 'emergency')) {
      addToast({
        type: 'error',
        message: 'Insufficient permissions for emergency actions'
      });
      return;
    }

    try {
      switch (action.action) {
        case 'platform_pause':
          // Update platform settings in Supabase
          await supabase
            .from('platform_settings')
            .upsert([
              { setting_key: 'emergency_paused', setting_value: 'true' },
              { setting_key: 'emergency_message', setting_value: action.reason },
              { setting_key: 'last_emergency_action', setting_value: 'Emergency Pause' }
            ]);
          // Also update localStorage for immediate effect
          localStorage.setItem('vntg_emergency_paused', 'true');
          localStorage.setItem('vntg_emergency_message', action.reason);
          break;
          
        case 'platform_resume':
          // Update platform settings in Supabase
          await supabase
            .from('platform_settings')
            .upsert([
              { setting_key: 'emergency_paused', setting_value: 'false' },
              { setting_key: 'emergency_message', setting_value: '' },
              { setting_key: 'last_emergency_action', setting_value: 'Platform Resumed' }
            ]);
          // Also update localStorage for immediate effect
          localStorage.setItem('vntg_emergency_paused', 'false');
          localStorage.setItem('vntg_emergency_message', '');
          break;
          
        case 'collection_pause':
          if (action.target) {
            // Update collection config in Supabase
            const { error } = await supabase
              .from('collection_config')
              .update({ paused: true })
              .eq('collection_name', action.target);

            if (error) {
              console.error('Error pausing collection:', error);
              throw error;
            }

            // Also update localStorage for immediate effect
            localStorage.setItem(`vntg_paused_${action.target}`, 'true');
            
            addToast({
              type: 'success',
              message: `${action.target.toUpperCase()} collection paused successfully`
            });
          }
          break;
          
        case 'collection_resume':
          if (action.target) {
            // Update collection config in Supabase
            const { error } = await supabase
              .from('collection_config')
              .update({ paused: false })
              .eq('collection_name', action.target);

            if (error) {
              console.error('Error resuming collection:', error);
              throw error;
            }

            // Also update localStorage for immediate effect
            localStorage.setItem(`vntg_paused_${action.target}`, 'false');
            
            addToast({
              type: 'success',
              message: `${action.target.toUpperCase()} collection resumed successfully`
            });
          }
          break;
          
        case 'phase_pause':
        case 'phase_resume':
          // Phase controls - for now, use localStorage until phase system is fully implemented
          if (action.target) {
            const [phaseType, collectionTier] = action.target.split(':');
            const isPause = action.action === 'phase_pause';
            
            // Validate phaseType exists
            if (phaseType && collectionTier) {
              localStorage.setItem(`vntg_${phaseType}_paused_${collectionTier}`, isPause.toString());
              
              addToast({
                type: 'success',
                message: `${phaseType.toUpperCase()} phase ${isPause ? 'paused' : 'resumed'} for ${collectionTier}`
              });
            } else {
              addToast({
                type: 'error',
                message: 'Invalid phase target format'
              });
            }
          }
          break;
      }

      // Log security event
      logSecurityEvent({
        type: 'emergency_action',
        details: action,
        severity: 'critical'
      });

      // Trigger platform-wide event for real-time updates
      window.dispatchEvent(new CustomEvent('admin-emergency-action', { detail: action }));

      // Reload state from Supabase
      await loadEmergencyState();
      setShowConfirmDialog(null);
      
      addToast({
        type: 'success',
        message: `Emergency action completed: ${action.action.replace('_', ' ')}`
      });

    } catch (error) {
      console.error('Emergency action failed:', error);
      addToast({
        type: 'error',
        message: 'Emergency action failed. Please try again.'
      });
    }
  };

  // Platform-wide pause/resume
  const togglePlatformPause = () => {
    const action = emergencyState.isPlatformPaused ? 'platform_resume' : 'platform_pause';
    const reason = action === 'platform_pause' 
      ? prompt('Emergency pause reason:') || 'Emergency pause initiated'
      : 'Platform operations resumed';

    if (action === 'platform_pause' && !reason.trim()) {
      alert('Emergency pause reason is required');
      return;
    }

    setShowConfirmDialog({
      action: action === 'platform_pause' ? 'PAUSE ENTIRE PLATFORM' : 'RESUME PLATFORM',
      callback: () => executeEmergencyAction({
        timestamp: Date.now(),
        action,
        reason,
        adminId: adminWallet?.role || 'unknown'
      })
    });
  };

  // Collection pause/resume
  const toggleCollectionPause = (collectionId: CollectionType) => {
    const isPaused = emergencyState.pausedCollections.includes(collectionId);
    const action = isPaused ? 'collection_resume' : 'collection_pause';
    const collectionName = CANDY_MACHINE_CONFIGS[collectionId].name;
    const reason = prompt(`Reason for ${action.replace('_', ' ')} ${collectionName}:`) || 
                   `${action.replace('_', ' ')} ${collectionName}`;

    if (!reason.trim()) return;

    setShowConfirmDialog({
      action: `${action.replace('_', ' ').toUpperCase()} ${collectionName}`,
      callback: () => executeEmergencyAction({
        timestamp: Date.now(),
        action,
        target: collectionId,
        reason,
        adminId: adminWallet?.role || 'unknown'
      })
    });
  };

  // Phase pause/resume
  const togglePhasePause = (collectionId: CollectionType, phase: string) => {
    const isPaused = emergencyState.pausedPhases[collectionId]?.includes(phase) || false;
    const action = isPaused ? 'phase_resume' : 'phase_pause';
    const collectionName = CANDY_MACHINE_CONFIGS[collectionId].name;
    const reason = prompt(`Reason for ${action.replace('_', ' ')} ${phase.toUpperCase()} phase of ${collectionName}:`) || 
                   `${action.replace('_', ' ')} ${phase.toUpperCase()} phase`;

    if (!reason.trim()) return;

    setShowConfirmDialog({
      action: `${action.replace('_', ' ').toUpperCase()} ${phase.toUpperCase()} phase for ${collectionName}`,
      callback: () => executeEmergencyAction({
        timestamp: Date.now(),
        action,
        target: `${phase}:${collectionId}`,
        reason,
        adminId: adminWallet?.role || 'unknown'
      })
    });
  };

  // Initialize
  useEffect(() => {
    const initializeComponent = async () => {
      await loadEmergencyState();
      setIsLoading(false);
    };
    
    initializeComponent();

    // Listen for emergency events
    const handleEmergencyEvent = () => loadEmergencyState();
    window.addEventListener('admin-emergency-toggle', handleEmergencyEvent);
    
    return () => {
      window.removeEventListener('admin-emergency-toggle', handleEmergencyEvent);
    };
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white">🚨 Emergency Controls</h2>
        <p className="text-gray-400 mt-1">Platform-wide pause/resume and emergency management</p>
      </div>

      {/* Platform Status */}
      <div className={`rounded-lg p-6 border-2 ${
        emergencyState.isPlatformPaused 
          ? 'bg-red-900 border-red-600' 
          : 'bg-green-900 border-green-600'
      }`}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className={`text-xl font-bold ${
              emergencyState.isPlatformPaused ? 'text-red-300' : 'text-green-300'
            }`}>
              Platform Status: {emergencyState.isPlatformPaused ? '⏸ PAUSED' : '▶ OPERATIONAL'}
            </h3>
            {emergencyState.emergencyMessage && (
              <p className="text-red-200 mt-2 font-medium">
                Reason: {emergencyState.emergencyMessage}
              </p>
            )}
            {emergencyState.lastEmergencyAction && (
              <p className="text-gray-300 mt-1 text-sm">
                Last action: {emergencyState.lastEmergencyAction}
              </p>
            )}
          </div>
          <button
            onClick={togglePlatformPause}
            className={`px-6 py-3 rounded-lg font-bold text-lg transition-colors ${
              emergencyState.isPlatformPaused
                ? 'bg-green-600 hover:bg-green-700 text-white'
                : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
          >
            {emergencyState.isPlatformPaused ? '▶ RESUME PLATFORM' : '⏸ EMERGENCY PAUSE'}
          </button>
        </div>
      </div>

      {/* Collection Controls */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-bold text-white mb-4">Collection Emergency Controls</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.entries(CANDY_MACHINE_CONFIGS).map(([id, config]) => {
            const collectionId = id as CollectionType;
            const isPaused = emergencyState.pausedCollections.includes(collectionId);
            
            return (
              <div key={id} className={`rounded-lg p-4 border ${
                isPaused ? 'bg-red-900 border-red-600' : 'bg-gray-700 border-gray-600'
              }`}>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold text-white">{config.name}</h4>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    isPaused ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                  }`}>
                    {isPaused ? 'PAUSED' : 'ACTIVE'}
                  </span>
                </div>
                
                {/* Phase Controls */}
                <div className="space-y-2 mb-3">
                  {['gtd', 'fcfs', 'public'].map(phase => {
                    const isPhasePaused = emergencyState.pausedPhases[collectionId]?.includes(phase) || false;
                    const isPhaseActive = !isPhasePaused;
                    
                    return (
                      <div key={phase} className="flex items-center justify-between text-sm">
                        <span className="text-gray-300">{phase.toUpperCase()} Phase</span>
                        <div className="flex items-center space-x-2">
                          <span className={`px-2 py-1 rounded text-xs ${
                            isPhasePaused ? 'bg-red-100 text-red-800' :
                            isPhaseActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                          }`}>
                            {isPhasePaused ? 'PAUSED' : isPhaseActive ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                          <button
                            onClick={() => togglePhasePause(collectionId, phase)}
                            className={`px-2 py-1 rounded text-xs font-medium ${
                              isPhasePaused
                                ? 'bg-green-600 hover:bg-green-700 text-white'
                                : 'bg-red-600 hover:bg-red-700 text-white'
                            }`}
                          >
                            {isPhasePaused ? 'Resume' : 'Pause'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                
                <button
                  onClick={() => toggleCollectionPause(collectionId)}
                  className={`w-full py-2 px-4 rounded font-medium transition-colors ${
                    isPaused
                      ? 'bg-green-600 hover:bg-green-700 text-white'
                      : 'bg-red-600 hover:bg-red-700 text-white'
                  }`}
                >
                  {isPaused ? '▶ Resume Collection' : '⏸ Pause Collection'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Emergency History */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-bold text-white mb-4">📋 Emergency Action History</h3>
        
        {emergencyState.emergencyHistory.length > 0 ? (
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {emergencyState.emergencyHistory.slice().reverse().map((action, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-700 rounded">
                <div>
                  <div className="text-white font-medium">
                    {action.action.replace('_', ' ').toUpperCase()}
                    {action.target && ` - ${action.target}`}
                  </div>
                  <div className="text-sm text-gray-300">{action.reason}</div>
                  <div className="text-xs text-gray-400">
                    By: {action.adminId} • {new Date(action.timestamp).toLocaleString()}
                  </div>
                </div>
                <div className={`px-2 py-1 rounded text-xs font-medium ${
                  action.action.includes('pause') ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                }`}>
                  {action.action.includes('pause') ? 'PAUSE' : 'RESUME'}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center text-gray-400 py-8">
            No emergency actions recorded
          </div>
        )}
      </div>

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-bold text-white mb-4">Confirm Emergency Action</h3>
            <p className="text-gray-300 mb-6">
              Are you sure you want to <span className="font-bold text-red-400">{showConfirmDialog.action}</span>?
            </p>
            <div className="flex space-x-3">
              <button
                onClick={showConfirmDialog.callback}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded font-medium"
              >
                Confirm
              </button>
              <button
                onClick={() => setShowConfirmDialog(null)}
                className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-2 px-4 rounded font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmergencyControls;