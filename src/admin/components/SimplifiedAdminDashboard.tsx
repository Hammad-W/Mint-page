// Simplified Admin Dashboard - Clean UX Hierarchy for VNTG NFT Collections
import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { CANDY_MACHINE_CONFIGS, CollectionType } from '../../config/candy-machines';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { useCollectionMintData } from '../../hooks/useCollectionMintData';
import { apiClient } from '../../services/apiClient';

interface CollectionData {
  id: CollectionType;
  name: string;
  minted: number;
  total: number;
  isActive: boolean;
  isPaused: boolean;
  price: number;
  currentPhase: 'gtd' | 'fcfs' | 'public' | 'ended';
  phaseEndTime?: Date;
}

interface PhaseControl {
  collection: CollectionType;
  phase: 'gtd' | 'fcfs' | 'public';
  isActive: boolean;
  startTime: Date;
  endTime: Date;
  supply: number;
  minted: number;
}

export const SimplifiedAdminDashboard: React.FC = () => {
  const { checkPermission, logSecurityEvent } = useAdminAuth();
  
  const [collections, setCollections] = useState<CollectionData[]>([]);
  const [phaseControls, setPhaseControls] = useState<PhaseControl[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Use the new mint data hook
  const collectionMintData = useCollectionMintData();

  // Load collection data from Supabase collection_config table
  const loadCollectionData = async () => {
    try {
      console.log('🔄 Admin: Loading collection data from collection_config table');
      
      // Read directly from collection_config table
      const { data: collectionsData, error } = await supabase
        .from('collection_config')
        .select('*');
        
      if (error) {
        throw error;
      }
      
      console.log('✅ Admin: Loaded collections:', collectionsData);
      
      if (collectionsData) {
        // Map Supabase data to our interface format
        const collectionData: CollectionData[] = collectionsData.map((dbCollection: any) => {
          // Get blockchain data from the hook
          const collectionType = dbCollection.collection_name as CollectionType;
          const mintData = collectionMintData[collectionType];
          
          // Get current phase from database
          const currentPhase = (dbCollection.current_phase || 'ended').toLowerCase() as 'gtd' | 'fcfs' | 'public' | 'ended';
          
          console.log(`📊 Admin: ${collectionType} - Phase: ${currentPhase}, Paused: ${dbCollection.paused}, Active: ${dbCollection.is_active}`);
          
          return {
            id: collectionType,
            name: `VNTG ${collectionType.charAt(0).toUpperCase() + collectionType.slice(1)} Relic`,
            minted: mintData?.minted || dbCollection.minted_count || 0,
            total: mintData?.total || dbCollection.max_supply || 100,
            isActive: dbCollection.is_active === true,
            isPaused: dbCollection.paused === true,
            price: dbCollection.base_price_sol || 1.0,
            currentPhase
          };
        });
        
        setCollections(collectionData);
      } else {
        console.error('Failed to load collections: No data returned');
        // Fallback to local config data
        const fallbackData = Object.entries(CANDY_MACHINE_CONFIGS).map(([id, config]) => ({
          id: id as CollectionType,
          name: config.name,
          minted: collectionMintData[id as CollectionType]?.minted || 0,
          total: collectionMintData[id as CollectionType]?.total || 0,
          isActive: true,
          isPaused: false,
          price: config.price,
          currentPhase: 'ended' as const
        }));
        setCollections(fallbackData);
      }
    } catch (error) {
      console.error('Error loading collection data:', error);
      // Fallback to local config data
      const fallbackData = Object.entries(CANDY_MACHINE_CONFIGS).map(([id, config]) => ({
        id: id as CollectionType,
        name: config.name,
        minted: collectionMintData[id as CollectionType]?.minted || 0,
        total: collectionMintData[id as CollectionType]?.total || 0,
        isActive: true,
        isPaused: false,
        price: config.price,
        currentPhase: 'ended' as const
      }));
      setCollections(fallbackData);
    }
  };

  // Load phase controls from API
  const loadPhaseControls = async () => {
    try {
      const response = await apiClient.getPhases();
      if (response.success && response.data) {
        const phases: PhaseControl[] = response.data.map((apiPhase: any) => ({
          collection: apiPhase.collection?.tier as CollectionType || 'common',
          phase: apiPhase.type?.toLowerCase() as 'gtd' | 'fcfs' | 'public',
          isActive: apiPhase.is_active,
          startTime: new Date(apiPhase.start_time),
          endTime: new Date(apiPhase.end_time),
          supply: apiPhase.max_mint_per_wallet * 100, // Estimate based on limits
          minted: 0 // Would need mint transaction data
        }));
        
        setPhaseControls(phases);
      } else {
        console.error('Failed to load phases:', response.error);
        // Fallback to generate default phases
        const fallbackPhases: PhaseControl[] = [];
        Object.keys(CANDY_MACHINE_CONFIGS).forEach(collectionId => {
          ['gtd', 'fcfs', 'public'].forEach((phaseType, index) => {
            fallbackPhases.push({
              collection: collectionId as CollectionType,
              phase: phaseType as 'gtd' | 'fcfs' | 'public',
              isActive: false,
              startTime: new Date(Date.now() + index * 24 * 60 * 60 * 1000),
              endTime: new Date(Date.now() + (index + 1) * 24 * 60 * 60 * 1000),
              supply: phaseType === 'gtd' ? 500 : phaseType === 'fcfs' ? 750 : 500,
              minted: 0
            });
          });
        });
        setPhaseControls(fallbackPhases);
      }
    } catch (error) {
      console.error('Error loading phases:', error);
      // Fallback to generate default phases
      const fallbackPhases: PhaseControl[] = [];
      Object.keys(CANDY_MACHINE_CONFIGS).forEach(collectionId => {
        ['gtd', 'fcfs', 'public'].forEach((phaseType, index) => {
          fallbackPhases.push({
            collection: collectionId as CollectionType,
            phase: phaseType as 'gtd' | 'fcfs' | 'public',
            isActive: false,
            startTime: new Date(Date.now() + index * 24 * 60 * 60 * 1000),
            endTime: new Date(Date.now() + (index + 1) * 24 * 60 * 60 * 1000),
            supply: phaseType === 'gtd' ? 500 : phaseType === 'fcfs' ? 750 : 500,
            minted: 0
          });
        });
      });
      setPhaseControls(fallbackPhases);
    }
  };

  // Toggle collection pause/resume - FIXED: Direct Supabase collection_config update
  const toggleCollectionPause = async (collectionId: CollectionType) => {
    if (!checkPermission('manage', 'collections')) {
      alert('Insufficient permissions');
      return;
    }

    const collection = collections.find(c => c.id === collectionId);
    if (!collection) {
      alert('Collection not found');
      return;
    }

    const newState = !collection.isPaused;
    
    try {
      console.log(`🔄 Admin: ${newState ? 'Pausing' : 'Resuming'} collection ${collectionId}`);
      
      // Update the paused field in collection_config table
      const { error: updateError, data } = await supabase
        .from('collection_config')
        .update({ 
          paused: newState,
          updated_at: new Date().toISOString()
        })
        .eq('collection_name', collectionId)
        .select();
        
      if (updateError) throw updateError;
      
      console.log(`✅ Admin: Collection ${collectionId} ${newState ? 'paused' : 'resumed'} successfully`);
      console.log(`✅ Admin: Database updated:`, data);
      
      logSecurityEvent({
        type: 'admin_action',
        details: { action: 'collection_pause_toggle', collection: collectionId, paused: newState },
        severity: 'medium'
      });
      
      alert(`✅ Collection ${collectionId} ${newState ? 'paused' : 'resumed'} successfully!`);
      
      await loadCollectionData();
      
      // Dispatch event for other components
      window.dispatchEvent(new CustomEvent('admin-emergency-action', { 
        detail: { action: 'collection_toggle', collection: collectionId } 
      }));
      
    } catch (error) {
      console.error(`❌ Admin: Failed to toggle collection pause for ${collectionId}:`, error);
      alert(`Failed to ${newState ? 'pause' : 'resume'} collection: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // Start phase - FIXED: Direct Supabase collection_config table update
  const startPhase = async (collection: CollectionType, phase: 'gtd' | 'fcfs' | 'public') => {
    if (!checkPermission('manage', 'phases')) {
      alert('Insufficient permissions');
      return;
    }

    try {
      console.log(`🔄 Admin: Starting ${phase.toUpperCase()} phase for ${collection}`);
      
      // Update the current_phase field in collection_config table
      const { error: updateError, data } = await supabase
        .from('collection_config')
        .update({ 
          current_phase: phase.toUpperCase(),
          updated_at: new Date().toISOString()
        })
        .eq('collection_name', collection)
        .select();
        
      if (updateError) throw updateError;
      
      console.log(`✅ Admin: ${phase.toUpperCase()} phase started for ${collection}`);
      console.log(`✅ Admin: Database updated:`, data);
      
      logSecurityEvent({
        type: 'admin_action',
        details: { action: 'phase_started', collection, phase },
        severity: 'high'
      });
      
      alert(`✅ ${phase.toUpperCase()} phase started for ${collection}!`);
      
      // Refresh local data
      await loadCollectionData();
      await loadPhaseControls();
      
    } catch (error) {
      console.error(`❌ Admin: ${phase.toUpperCase()} phase start failed for ${collection}:`, error);
      alert(`Failed to start ${phase.toUpperCase()} phase: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // End phase - FIXED: Direct Supabase collection_config table update
  const endPhase = async (collection: CollectionType, phase: 'gtd' | 'fcfs' | 'public') => {
    if (!checkPermission('manage', 'phases')) {
      alert('Insufficient permissions');
      return;
    }

    try {
      console.log(`🔄 Admin: Ending ${phase.toUpperCase()} phase for ${collection}`);
      
      // Set current_phase to 'ENDED' in collection_config table
      const { error: updateError, data } = await supabase
        .from('collection_config')
        .update({ 
          current_phase: 'ENDED',
          updated_at: new Date().toISOString()
        })
        .eq('collection_name', collection)
        .select();
        
      if (updateError) throw updateError;
      
      console.log(`✅ Admin: ${phase.toUpperCase()} phase ended for ${collection}`);
      console.log(`✅ Admin: Database updated:`, data);
      
      logSecurityEvent({
        type: 'admin_action',
        details: { action: 'phase_ended', collection, phase },
        severity: 'high'
      });
      
      alert(`✅ ${phase.toUpperCase()} phase ended for ${collection}!`);
      
      // Refresh local data
      await loadCollectionData();
      await loadPhaseControls();
      
    } catch (error) {
      console.error(`❌ Admin: ${phase.toUpperCase()} phase end failed for ${collection}:`, error);
      alert(`Failed to end ${phase.toUpperCase()} phase: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // Modify phase duration (extend or decrease)
  const modifyPhaseDuration = async (collection: CollectionType, phase: 'gtd' | 'fcfs' | 'public', hours: number) => {
    if (!checkPermission('manage', 'phases')) {
      alert('Insufficient permissions');
      return;
    }

    try {
      // Find the active phase to modify
      const phasesResponse = await apiClient.getPhases();
      if (!phasesResponse.success) {
        throw new Error('Failed to get phases data');
      }

      // Find the collection first
      const collectionsResponse = await apiClient.getCollections();
      const apiCollection = collectionsResponse.data?.find((c: any) => c.tier === collection);
      
      if (!apiCollection) {
        throw new Error(`Collection '${collection}' not found`);
      }

      // Find the active phase of this type for this collection
      const activePhase = phasesResponse.data?.find((p: any) => 
        p.collection_id === apiCollection.id && 
        p.type.toLowerCase() === phase.toLowerCase() && 
        p.is_active
      );

      if (!activePhase) {
        throw new Error(`No active ${phase.toUpperCase()} phase found for ${collection}`);
      }

      // Extend by hours (convert to minutes)
      const extendMinutes = Math.abs(hours * 60);
      const response = await apiClient.extendPhase(activePhase.id, extendMinutes);
      
      if (response.success) {
        const action = hours > 0 ? 'extended' : 'shortened';
        logSecurityEvent({
          type: 'admin_action',
          details: { action: `phase_${action}`, collection, phase, hours: Math.abs(hours) },
          severity: 'medium'
        });
        
        await loadPhaseControls();
        
        console.log(`Successfully ${action} ${phase.toUpperCase()} phase by ${Math.abs(hours)} hours`);
      } else {
        throw new Error(response.error || 'Failed to modify phase duration');
      }
    } catch (error) {
      console.error('Failed to modify phase duration:', error);
      alert(`Failed to modify ${phase.toUpperCase()} phase duration: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // Set exact phase duration
  const setPhaseDuration = (collection: CollectionType, phase: 'gtd' | 'fcfs' | 'public', hours: number) => {
    if (!checkPermission('manage', 'phases')) {
      alert('Insufficient permissions');
      return;
    }

    const now = new Date();
    const newEndTime = new Date(now.getTime() + hours * 60 * 60 * 1000);
    
    localStorage.setItem(`vntg_phase_${phase}_end_${collection}`, newEndTime.getTime().toString());
    
    logSecurityEvent({
      type: 'admin_action',
      details: { action: 'phase_duration_set', collection, phase, hours },
      severity: 'medium'
    });
    
    loadPhaseControls();
  };

  // Reset GTD - PRODUCTION: Exact database schema implementation
  const resetGTD = async (collection: CollectionType) => {
    try {
      const now = new Date();
      
      console.log(`Starting GTD reset for: ${collection}`);
      
      const { data, error } = await supabase
        .from('collection_config')
        .update({
          current_phase: 'GTD',
          phase_start_time: now.toISOString(),
          cycle_start_time: now.toISOString(),
          auto_advance: true,
          paused: false,
          updated_at: now.toISOString()
        })
        .eq('collection_name', collection)
        .select();
        
      if (error) {
        console.error('GTD Reset Error:', error);
        alert(`Reset failed: ${error.message}`);
        return false;
      }
      
      console.log('GTD Reset Success:', data);
      alert(`GTD reset successful for ${collection}`);
      
      // Refresh admin data
      await loadCollectionData();
      
      return true;
      
    } catch (error) {
      console.error('GTD Reset Exception:', error);
      alert(`Reset error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return false;
    }
  };

  // Extend phase time - FIXED: Direct Supabase database update
  const extendPhaseTime = async (collectionName: string, additionalHours: number) => {
    if (!checkPermission('manage', 'phases')) {
      alert('Insufficient permissions');
      return false;
    }

    try {
      console.log(`🔄 Admin: Extending ${collectionName} phase by ${additionalHours} hours`);
      
      // Get current phase data
      const { data: currentData, error: fetchError } = await supabase
        .from('collection_config')
        .select('current_phase, phase_end_time')
        .eq('collection_name', collectionName)
        .single();
      
      if (fetchError) {
        throw fetchError;
      }
      
      if (!currentData || !currentData.phase_end_time) {
        throw new Error(`No active phase with end time found for ${collectionName}`);
      }
      
      // Calculate new end time
      const currentEndTime = new Date(currentData.phase_end_time);
      const additionalMs = additionalHours * 60 * 60 * 1000;
      const newEndTime = new Date(currentEndTime.getTime() + additionalMs);
      
      // Update database
      const { error: updateError } = await supabase
        .from('collection_config')
        .update({
          phase_end_time: newEndTime.toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('collection_name', collectionName);
      
      if (updateError) {
        throw updateError;
      }
      
      console.log(`✅ Admin: Extended ${collectionName} ${currentData.current_phase} phase by ${additionalHours} hours`);
      console.log(`✅ Admin: New end time: ${newEndTime.toISOString()}`);
      
      // Log security event
      logSecurityEvent({
        type: 'admin_action',
        details: { 
          action: 'phase_extended', 
          collection: collectionName, 
          phase: currentData.current_phase,
          hours: additionalHours,
          newEndTime: newEndTime.toISOString()
        },
        severity: 'medium'
      });
      
      // Refresh admin data
      await loadCollectionData();
      await loadPhaseControls();
      
      alert(`✅ ${currentData.current_phase} phase extended by ${additionalHours} hours`);
      return true;
      
    } catch (error) {
      console.error(`❌ Admin: Phase extension failed:`, error);
      alert(`❌ Phase extension failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return false;
    }
  };

  // Transition to next phase - FIXED: Use direct phase_config updates
  const transitionToNextPhase = async (collection: CollectionType) => {
    if (!checkPermission('manage', 'phases')) {
      alert('Insufficient permissions');
      return;
    }

    try {
      // Find the current active phase
      const { data: currentActivePhase } = await supabase
        .from('phase_config')
        .select('phase_type')
        .eq('collection_id', collection)
        .eq('is_active', true)
        .single();

      if (!currentActivePhase) {
        alert('No active phase to transition from');
        return;
      }

      const currentPhase = currentActivePhase.phase_type.toLowerCase();
      
      // End current phase
      await endPhase(collection, currentPhase as 'gtd' | 'fcfs' | 'public');
      
      // Start next phase based on sequence
      let nextPhase: 'gtd' | 'fcfs' | 'public' | null = null;
      switch (currentPhase) {
        case 'gtd':
          nextPhase = 'fcfs';
          break;
        case 'fcfs':
          nextPhase = 'public';
          break;
        case 'public':
          alert('All phases completed');
          return;
      }

      if (nextPhase) {
        await startPhase(collection, nextPhase);
        logSecurityEvent({
          type: 'admin_action',
          details: { action: 'phase_transition', collection, from: currentPhase, to: nextPhase },
          severity: 'high'
        });
      }
    } catch (error) {
      console.error('Failed to transition phase:', error);
      alert(`Failed to transition phase: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // Initialize
  useEffect(() => {
    const initializeData = async () => {
      setIsLoading(true);
      await loadCollectionData();
      await loadPhaseControls();
      setIsLoading(false);
    };
    
    initializeData();
  }, [collectionMintData]); // Re-run when blockchain data changes

  // Format phase time remaining
  const getTimeRemaining = (endTime: Date) => {
    const now = new Date();
    const diff = endTime.getTime() - now.getTime();
    
    if (diff <= 0) return 'Ended';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    return `${hours}h ${minutes}m`;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white">Admin Dashboard</h1>
        <p className="text-gray-400 mt-1">Simplified collection and phase management</p>
      </div>

      {/* Collections Overview */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">Collections Overview</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {collections.map((collection) => (
            <div key={collection.id} className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between items-start mb-3">
                <h3 className="text-lg font-semibold text-white">{collection.name}</h3>
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  collection.isPaused ? 'bg-red-100 text-red-800' :
                  collection.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                }`}>
                  {collection.isPaused ? 'Paused' : collection.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              
              {/* Minting Progress */}
              <div className="mb-4">
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-300">Minted</span>
                  <span className="text-white font-medium">{collection.minted}/{collection.total}</span>
                </div>
                <div className="w-full bg-gray-600 rounded-full h-2">
                  <div 
                    className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(collection.minted / collection.total) * 100}%` }}
                  ></div>
                </div>
                <div className="text-xs text-gray-400 mt-1">
                  {((collection.minted / collection.total) * 100).toFixed(1)}% complete
                </div>
              </div>

              {/* Current Phase */}
              <div className="mb-4">
                <div className="text-sm text-gray-400 mb-1">Current Phase</div>
                <div className={`px-3 py-1 rounded-full text-xs font-medium inline-block ${
                  collection.currentPhase === 'gtd' ? 'bg-green-100 text-green-800' :
                  collection.currentPhase === 'fcfs' ? 'bg-blue-100 text-blue-800' :
                  collection.currentPhase === 'public' ? 'bg-purple-100 text-purple-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {collection.currentPhase === 'ended' ? 'Not Started' : collection.currentPhase.toUpperCase()}
                </div>
              </div>

              {/* Pause/Resume Button */}
              <button
                onClick={() => toggleCollectionPause(collection.id)}
                className={`w-full py-2 px-4 rounded-lg font-medium transition-colors ${
                  collection.isPaused
                    ? 'bg-green-600 hover:bg-green-700 text-white'
                    : 'bg-red-600 hover:bg-red-700 text-white'
                }`}
              >
                {collection.isPaused ? '▶ Resume Minting' : '⏸ Pause Minting'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Phase Management */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">Phase Management (GTD/FCFS/Public)</h2>
        
        {/* Currently Running Phases Summary */}
        <div className="bg-gray-700 rounded-lg p-4 mb-6">
          <h3 className="text-lg font-semibold text-white mb-3">🔄 Currently Running Phases</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {Object.keys(CANDY_MACHINE_CONFIGS).map(collectionId => {
              const collectionName = CANDY_MACHINE_CONFIGS[collectionId as CollectionType].name;
              const currentPhase = localStorage.getItem(`vntg_current_phase_${collectionId}`) || 'ended';
              const isActive = currentPhase !== 'ended';
              
              return (
                <div key={collectionId} className="bg-gray-600 rounded p-3 text-center">
                  <div className="text-sm font-medium text-gray-300">{collectionName}</div>
                  <div className={`text-lg font-bold ${
                    isActive ? (
                      currentPhase === 'gtd' ? 'text-green-400' :
                      currentPhase === 'fcfs' ? 'text-blue-400' : 'text-purple-400'
                    ) : 'text-gray-400'
                  }`}>
                    {isActive ? currentPhase.toUpperCase() : 'IDLE'}
                  </div>
                  {isActive && (
                    <div className="text-xs text-gray-400 mt-1">
                      {getTimeRemaining(new Date(localStorage.getItem(`vntg_phase_${currentPhase}_end_${collectionId}`) || Date.now()))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        
        <div className="space-y-6">
          {Object.keys(CANDY_MACHINE_CONFIGS).map(collectionId => {
            const collectionPhases = phaseControls.filter(p => p.collection === collectionId);
            const collectionName = CANDY_MACHINE_CONFIGS[collectionId as CollectionType].name;
            
            return (
              <div key={collectionId} className="bg-gray-700 rounded-lg p-4">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-white">{collectionName}</h3>
                  
                  {/* Collection-level controls */}
                  <div className="flex space-x-2">
                    <button
                      onClick={() => {
                        if (window.confirm(`Transition ${collectionName} to the next phase?`)) {
                          transitionToNextPhase(collectionId as CollectionType);
                        }
                      }}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white py-1 px-3 rounded text-xs font-medium"
                    >
                      Next Phase
                    </button>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {collectionPhases.map((phase) => (
                    <div key={`${phase.collection}-${phase.phase}`} className="bg-gray-600 rounded-lg p-4">
                      <div className="flex justify-between items-center mb-3">
                        <h4 className="font-medium text-white">{phase.phase.toUpperCase()}</h4>
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          phase.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                        }`}>
                          {phase.isActive ? 'Running' : 'Inactive'}
                        </span>
                      </div>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-300">Supply:</span>
                          <span className="text-white">{phase.minted}/{phase.supply}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-300">Time left:</span>
                          <span className="text-white">{getTimeRemaining(phase.endTime)}</span>
                        </div>
                      </div>
                      
                      <div className="space-y-2 mt-4">
                        {/* Phase Control Buttons */}
                        <div className="flex space-x-1">
                          {phase.isActive ? (
                            <button
                              onClick={() => endPhase(phase.collection, phase.phase)}
                              className="flex-1 bg-red-600 hover:bg-red-700 text-white py-1 px-2 rounded text-xs font-medium"
                            >
                              End
                            </button>
                          ) : (
                            <button
                              onClick={() => startPhase(phase.collection, phase.phase)}
                              className="flex-1 bg-green-600 hover:bg-green-700 text-white py-1 px-2 rounded text-xs font-medium"
                            >
                              Start
                            </button>
                          )}
                          
                          <button
                            onClick={() => {
                              const hours = prompt('Set duration (hours from now):');
                              if (hours && !isNaN(Number(hours)) && Number(hours) > 0) {
                                setPhaseDuration(phase.collection, phase.phase, Number(hours));
                              }
                            }}
                            className="flex-1 bg-purple-600 hover:bg-purple-700 text-white py-1 px-2 rounded text-xs font-medium"
                          >
                            Set
                          </button>
                        </div>

                        {/* Duration Modification Buttons */}
                        <div className="flex space-x-1">
                          <button
                            onClick={() => modifyPhaseDuration(phase.collection, phase.phase, 1)}
                            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-1 px-2 rounded text-xs font-medium"
                          >
                            +1h
                          </button>
                          <button
                            onClick={() => modifyPhaseDuration(phase.collection, phase.phase, 6)}
                            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-1 px-2 rounded text-xs font-medium"
                          >
                            +6h
                          </button>
                          <button
                            onClick={() => modifyPhaseDuration(phase.collection, phase.phase, -1)}
                            className="flex-1 bg-orange-600 hover:bg-orange-700 text-white py-1 px-2 rounded text-xs font-medium"
                          >
                            -1h
                          </button>
                          <button
                            onClick={() => {
                              const hours = prompt('Modify duration by hours (+/- hours):');
                              if (hours && !isNaN(Number(hours))) {
                                modifyPhaseDuration(phase.collection, phase.phase, Number(hours));
                              }
                            }}
                            className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-1 px-2 rounded text-xs font-medium"
                          >
                            Custom
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default SimplifiedAdminDashboard;