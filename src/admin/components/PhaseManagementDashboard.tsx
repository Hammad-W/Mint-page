// src/admin/components/PhaseManagementDashboard.tsx - Simple Phase Management
import React, { useState, useEffect } from 'react';
import { CollectionType } from '../../config/candy-machines';
import { supabase } from '../../lib/supabase';
import { phaseTimingService } from '../../services/PhaseTimingService';
import { ProductionCountdown } from '../../components/ProductionCountdown';

interface PhaseData {
  collection_name: string;
  current_phase: 'GTD' | 'FCFS' | 'PUBLIC' | 'ENDED';
  phase_start_time: string;
  paused: boolean;
  base_price_sol: number;
  whitelist_price_sol: number;
}

type MintPhase = 'GTD' | 'FCFS' | 'PUBLIC' | 'ENDED';

export const PhaseManagementDashboard: React.FC = () => {
  const [phaseData, setPhaseData] = useState<PhaseData[]>([]);
  const [selectedCollection, setSelectedCollection] = useState<CollectionType>('common');
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Load phase data directly from database
  const loadPhaseData = async () => {
    try {
      setRefreshing(true);
      console.log('📊 Loading phase data from database');
      
      const { data, error: dbError } = await supabase
        .from('collection_config')
        .select('*')
        .neq('current_phase', 'ENDED');
      
      if (dbError) {
        throw dbError;
      }
      
      setPhaseData(data || []);
      console.log('✅ Phase data loaded:', data?.length || 0);
      setError(null);
      
    } catch (error) {
      console.error('❌ Load phase data failed:', error);
      setError(`Failed to load phase data: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setRefreshing(false);
    }
  };

  // Initialize and set up auto-refresh
  useEffect(() => {
    loadPhaseData();
    
    // EMERGENCY FIX: Disabled 30-second polling to prevent database overload
    // const interval = setInterval(loadPhaseData, 30000);
    
    return () => {
      // clearInterval(interval);
    };
  }, []);

  // Reset GTD phase using PhaseTimingService
  const handleResetGTD = async (collectionName: CollectionType) => {
    if (!window.confirm(`Reset ${collectionName.toUpperCase()} to GTD phase? This will restart the entire phase cycle with 2-day timer.`)) {
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await phaseTimingService.resetToGTD(collectionName);
      
      if (result.success) {
        setSuccess(`✅ ${result.message} - GTD phase will run for 2 days`);
        await loadPhaseData();
      } else {
        setError(`❌ ${result.message}`);
      }
      
    } catch (error: any) {
      setError(`Reset GTD failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Advance to next phase using PhaseTimingService
  const handleAdvancePhase = async (collectionName: CollectionType) => {
    if (!window.confirm(`Advance ${collectionName.toUpperCase()} to the next phase? This will start a new 2-day timer.`)) {
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await phaseTimingService.advancePhase(collectionName);
      
      if (result.success) {
        setSuccess(`✅ Successfully advanced ${collectionName} to ${result.new_phase} phase`);
        await loadPhaseData();
      } else {
        setError(`❌ ${result.message}`);
      }
      
    } catch (error: any) {
      setError(`Advance phase failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // End current phase - direct database operation
  const handleEndPhase = async (collectionName: CollectionType) => {
    if (!window.confirm(`End current phase for ${collectionName.toUpperCase()}? This will stop all minting.`)) {
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      const { error: updateError } = await supabase
        .from('collection_config')
        .update({
          current_phase: 'ENDED',
          updated_at: new Date().toISOString()
        })
        .eq('collection_name', collectionName);
      
      if (updateError) {
        throw updateError;
      }
      
      setSuccess(`Successfully ended phase for ${collectionName}`);
      await loadPhaseData();
      
    } catch (error: any) {
      setError(`End phase failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle collection pause - direct database operation
  const handleTogglePause = async (collectionName: CollectionType, shouldPause: boolean) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const { error: updateError } = await supabase
        .from('collection_config')
        .update({
          paused: shouldPause,
          updated_at: new Date().toISOString()
        })
        .eq('collection_name', collectionName);
      
      if (updateError) {
        throw updateError;
      }
      
      setSuccess(`Collection ${collectionName} ${shouldPause ? 'paused' : 'resumed'} successfully`);
      await loadPhaseData();
      
    } catch (error: any) {
      setError(`Toggle pause failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Extend phase duration using PhaseTimingService
  const handleExtendPhase = async (collectionName: CollectionType, additionalHours: number) => {
    if (!window.confirm(`Extend ${collectionName.toUpperCase()} current phase by ${additionalHours} hours? This will update the countdown in real-time.`)) {
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await phaseTimingService.extendPhase(collectionName, additionalHours);
      
      if (result.success) {
        setSuccess(`✅ ${result.message} - Users will see updated countdown immediately`);
        await loadPhaseData();
      } else {
        setError(`❌ ${result.message}`);
      }
      
    } catch (error: any) {
      setError(`Extend phase failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Custom extension with user input
  const handleCustomExtension = async (collectionName: CollectionType) => {
    const hours = prompt(`How many hours to extend ${collectionName.toUpperCase()} phase?`, '6');
    if (!hours || isNaN(Number(hours)) || Number(hours) <= 0) {
      return;
    }
    
    await handleExtendPhase(collectionName, Number(hours));
  };

  // Clear messages after delay
  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess(null);
        setError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [success, error]);

  const getPhaseColor = (phase: string) => {
    const colors: Record<string, string> = {
      'GTD': 'bg-green-500',
      'FCFS': 'bg-blue-500',
      'PUBLIC': 'bg-purple-500',
      'ENDED': 'bg-gray-500'
    };
    return colors[phase] || 'bg-gray-500';
  };

  const getPhaseTextColor = (phase: string) => {
    const colors: Record<string, string> = {
      'GTD': 'text-green-700',
      'FCFS': 'text-blue-700',
      'PUBLIC': 'text-purple-700',
      'ENDED': 'text-gray-700'
    };
    return colors[phase] || 'text-gray-700';
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Phase Management Dashboard</h1>
          <p className="text-gray-400 mt-1">
            Control GTD → FCFS → PUBLIC phases for all collections
          </p>
        </div>
        
        <div className="flex space-x-3">
          <button
            onClick={loadPhaseData}
            disabled={refreshing}
            className={`px-4 py-2 rounded-lg text-white font-semibold ${
              refreshing 
                ? 'bg-gray-600 cursor-not-allowed' 
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {refreshing ? '🔄 Refreshing...' : '🔄 Refresh'}
          </button>
        </div>
      </div>

      {/* Success/Error Messages */}
      {success && (
        <div className="bg-green-900 border border-green-700 rounded-lg p-4">
          <p className="text-green-300">✅ {success}</p>
        </div>
      )}

      {error && (
        <div className="bg-red-900 border border-red-700 rounded-lg p-4">
          <p className="text-red-300">❌ {error}</p>
        </div>
      )}

      {/* Active Phases Overview */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">Collection Phases</h2>
        
        {phaseData.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-400 mb-4">No phase data found</p>
            <button
              onClick={loadPhaseData}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
            >
              Load Data
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="pb-3 text-gray-400 font-medium">Collection</th>
                  <th className="pb-3 text-gray-400 font-medium">Current Phase</th>
                  <th className="pb-3 text-gray-400 font-medium">Price</th>
                  <th className="pb-3 text-gray-400 font-medium">Status</th>
                  <th className="pb-3 text-gray-400 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {phaseData.map((phase) => {
                  const currentPrice = phase.current_phase === 'PUBLIC' ? phase.base_price_sol : phase.whitelist_price_sol;
                  
                  return (
                    <tr key={phase.collection_name} className="border-b border-gray-700">
                      <td className="py-4 text-white font-medium capitalize">{phase.collection_name}</td>
                      <td className="py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${getPhaseColor(phase.current_phase)} text-white`}>
                          {phase.current_phase}
                        </span>
                      </td>
                      <td className="py-4 text-gray-300">{currentPrice} SOL</td>
                      <td className="py-4">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          phase.paused 
                            ? 'bg-red-100 text-red-800' 
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {phase.paused ? 'Paused' : 'Active'}
                        </span>
                      </td>
                      <td className="py-4">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => setSelectedCollection(phase.collection_name as CollectionType)}
                            className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-1 rounded text-xs"
                          >
                            Manage
                          </button>
                          <button
                            onClick={() => handleTogglePause(phase.collection_name as CollectionType, !phase.paused)}
                            disabled={isLoading}
                            className={`px-3 py-1 rounded text-xs text-white ${
                              phase.paused 
                                ? 'bg-green-600 hover:bg-green-700' 
                                : 'bg-red-600 hover:bg-red-700'
                            } disabled:bg-gray-600`}
                          >
                            {phase.paused ? 'Resume' : 'Pause'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detailed Management Panel */}
      {selectedCollection && (
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-white">
              Manage {selectedCollection.toUpperCase()} Collection
            </h2>
            <button
              onClick={() => setSelectedCollection('' as CollectionType)}
              className="text-gray-400 hover:text-white"
            >
              ✕ Close
            </button>
          </div>

          {/* Live Countdown */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-3">Live Phase Timer</h3>
            <ProductionCountdown
              collectionId={selectedCollection}
              showNextPhase={true}
            />
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Phase Control Actions */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-white">Phase Controls</h3>
              
              <div className="grid grid-cols-1 gap-3">
                <button
                  onClick={() => handleResetGTD(selectedCollection)}
                  disabled={isLoading}
                  className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white px-4 py-3 rounded-lg font-medium"
                >
                  🔄 Reset to GTD Phase
                </button>
                
                <button
                  onClick={() => handleAdvancePhase(selectedCollection)}
                  disabled={isLoading}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-4 py-3 rounded-lg font-medium"
                >
                  ⏭️ Advance to Next Phase
                </button>
                
                <button
                  onClick={() => handleEndPhase(selectedCollection)}
                  disabled={isLoading}
                  className="bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white px-4 py-3 rounded-lg font-medium"
                >
                  🏁 End Current Phase
                </button>
              </div>
            </div>

            {/* Real-Time Phase Extension */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-white">⏰ Real-Time Phase Extension</h3>
              
              <div className="space-y-3">
                <p className="text-gray-300 text-sm">
                  Extend current phase - users will see updated countdown immediately:
                </p>
                
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleExtendPhase(selectedCollection, 1)}
                    disabled={isLoading}
                    className="bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 text-white px-3 py-2 rounded text-sm font-medium"
                  >
                    ⏰ +1 Hour
                  </button>
                  <button
                    onClick={() => handleExtendPhase(selectedCollection, 3)}
                    disabled={isLoading}
                    className="bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 text-white px-3 py-2 rounded text-sm font-medium"
                  >
                    ⏰ +3 Hours
                  </button>
                  <button
                    onClick={() => handleExtendPhase(selectedCollection, 6)}
                    disabled={isLoading}
                    className="bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 text-white px-3 py-2 rounded text-sm font-medium"
                  >
                    ⏰ +6 Hours
                  </button>
                  <button
                    onClick={() => handleExtendPhase(selectedCollection, 12)}
                    disabled={isLoading}
                    className="bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 text-white px-3 py-2 rounded text-sm font-medium"
                  >
                    ⏰ +12 Hours
                  </button>
                  <button
                    onClick={() => handleExtendPhase(selectedCollection, 24)}
                    disabled={isLoading}
                    className="bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 text-white px-3 py-2 rounded text-sm font-medium"
                  >
                    🔥 +1 Day
                  </button>
                  <button
                    onClick={() => handleCustomExtension(selectedCollection)}
                    disabled={isLoading}
                    className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white px-3 py-2 rounded text-sm font-medium"
                  >
                    ⚙️ Custom
                  </button>
                </div>
                
                <div className="bg-blue-900 border border-blue-700 rounded-lg p-3 mt-4">
                  <p className="text-blue-200 text-xs">
                    ⚡ <strong>Real-time updates:</strong> When you extend a phase, all users will immediately see the updated countdown timer without refreshing their page.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};