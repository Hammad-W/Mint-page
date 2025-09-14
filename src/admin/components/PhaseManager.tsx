// admin/components/PhaseManager.tsx - Enhanced Phase Management and Scheduling System
import React, { useState, useEffect } from 'react';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { CollectionType, CANDY_MACHINE_CONFIGS } from '../../config/candy-machines';
import { apiClient } from '../../services/apiClient';

interface PhaseConfiguration {
  id: 'gtd' | 'fcfs' | 'public';
  name: string;
  description: string;
  startTime: Date | null;
  endTime: Date | null;
  maxMints: number;
  discount: number;
  requiresWhitelist: boolean;
  isActive: boolean;
  price?: number;
  collections: CollectionType[];
}

interface PhaseSchedule {
  collection: CollectionType;
  phases: PhaseConfiguration[];
  currentPhase: string | null;
  nextPhase: string | null;
  timeToNext: number;
}

interface PhaseTemplate {
  name: string;
  description: string;
  duration: number; // in hours
  phases: Partial<PhaseConfiguration>[];
}

interface ScheduledEvent {
  id: string;
  type: 'phase_start' | 'phase_end' | 'collection_launch' | 'maintenance';
  collectionId: CollectionType;
  phaseId?: string;
  scheduledTime: Date;
  executed: boolean;
  description: string;
  createdBy: string;
  createdAt: Date;
}

export const PhaseManager: React.FC = () => {
  const { adminWallet, checkPermission, logSecurityEvent } = useAdminAuth();
  
  const [phaseSchedules, setPhaseSchedules] = useState<PhaseSchedule[]>([]);
  const [selectedCollection, setSelectedCollection] = useState<CollectionType>('common');
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Enhanced scheduling features
  const [scheduledEvents, setScheduledEvents] = useState<ScheduledEvent[]>([]);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<PhaseTemplate | null>(null);
  const [viewMode, setViewMode] = useState<'phases' | 'schedule' | 'templates'>('phases');

  const [globalPhases, setGlobalPhases] = useState<PhaseConfiguration[]>([
    {
      id: 'gtd',
      name: 'Guaranteed (GTD)',
      description: 'Guaranteed whitelist phase with maximum discount',
      startTime: null,
      endTime: null,
      maxMints: 3,
      discount: 15,
      requiresWhitelist: true,
      isActive: false,
      collections: ['common', 'rare', 'epic', 'legendary']
    },
    {
      id: 'fcfs',
      name: 'First Come First Serve',
      description: 'First come first serve phase with moderate discount',
      startTime: null,
      endTime: null,
      maxMints: 2,
      discount: 10,
      requiresWhitelist: false,
      isActive: false,
      collections: ['common', 'rare', 'epic', 'legendary']
    },
    {
      id: 'public',
      name: 'Public Mint',
      description: 'Open public minting at full price',
      startTime: null,
      endTime: null,
      maxMints: 5,
      discount: 0,
      requiresWhitelist: false,
      isActive: false,
      collections: ['common', 'rare', 'epic', 'legendary']
    }
  ]);

  // Predefined phase templates
  const phaseTemplates: PhaseTemplate[] = [
    {
      name: 'Standard Launch (72h)',
      description: 'GTD → FCFS → Public over 72 hours',
      duration: 72,
      phases: [
        { id: 'gtd', startTime: null, discount: 15, maxMints: 3 },
        { id: 'fcfs', startTime: null, discount: 10, maxMints: 5 },
        { id: 'public', startTime: null, discount: 0, maxMints: 10 }
      ]
    },
    {
      name: 'Flash Drop (6h)',
      description: 'Quick GTD and immediate public',
      duration: 6,
      phases: [
        { id: 'gtd', startTime: null, discount: 20, maxMints: 2 },
        { id: 'public', startTime: null, discount: 0, maxMints: 5 }
      ]
    },
    {
      name: 'Extended Launch (1 week)',
      description: 'Extended phases with gradual pricing',
      duration: 168,
      phases: [
        { id: 'gtd', startTime: null, discount: 25, maxMints: 5 },
        { id: 'fcfs', startTime: null, discount: 15, maxMints: 10 },
        { id: 'public', startTime: null, discount: 5, maxMints: 20 }
      ]
    }
  ];

  // Load phase configurations from API
  const loadPhaseConfigurations = async () => {
    try {
      setIsLoading(true);
      const schedules: PhaseSchedule[] = [];
      
      // Get all collections from API
      const collectionsResponse = await apiClient.getCollections();
      const apiCollections = collectionsResponse.data || [];
      
      // Get all phases from API
      const phasesResponse = await apiClient.getPhases();
      const apiPhases = phasesResponse.data || [];
      
      Object.entries(CANDY_MACHINE_CONFIGS).forEach(([collectionId, config]) => {
        const id = collectionId as CollectionType;
        
        // Find the collection in the API data
        const apiCollection = apiCollections.find((col: any) => col.tier === id);
        
        // Find phases for this collection
        const collectionPhases = apiCollection ? 
          apiPhases.filter((phase: any) => phase.collection_id === apiCollection.id) : [];
        
        // Map API phases to local phase structure
        let phases = globalPhases.map(globalPhase => {
          const apiPhase = collectionPhases.find((ap: any) => ap.type === globalPhase.id.toUpperCase());
          
          if (apiPhase) {
            return {
              ...globalPhase,
              startTime: apiPhase.start_time ? new Date(apiPhase.start_time) : null,
              endTime: apiPhase.end_time ? new Date(apiPhase.end_time) : null,
              isActive: apiPhase.is_active,
              maxMints: apiPhase.max_mint_per_wallet || globalPhase.maxMints,
              price: apiPhase.price_override || config.price * (1 - globalPhase.discount / 100)
            };
          } else {
            return {
              ...globalPhase,
              price: config.price * (1 - globalPhase.discount / 100)
            };
          }
        });

        // Determine current and next phase
        const now = new Date();
        let currentPhase = null;
        let nextPhase = null;
        let timeToNext = 0;

        const sortedPhases = [...phases].sort((a, b) => {
          if (!a.startTime) return 1;
          if (!b.startTime) return -1;
          return a.startTime.getTime() - b.startTime.getTime();
        });

        for (const phase of sortedPhases) {
          if (phase.startTime && phase.endTime) {
            if (now >= phase.startTime && now <= phase.endTime && phase.isActive) {
              currentPhase = phase.id;
              break;
            } else if (now < phase.startTime && phase.isActive) {
              nextPhase = phase.id;
              timeToNext = phase.startTime.getTime() - now.getTime();
              break;
            }
          }
        }

        schedules.push({
          collection: id,
          phases,
          currentPhase,
          nextPhase,
          timeToNext
        });
      });

      setPhaseSchedules(schedules);
    } catch (error) {
      console.error('Error loading phase configurations:', error);
      setError('Failed to load phase configurations');
    } finally {
      setIsLoading(false);
    }
  };

  // Save phase configurations to API
  const savePhaseConfiguration = async (collectionId: CollectionType, phases: PhaseConfiguration[]) => {
    try {
      // Get the collection ID from the API
      const collectionsResponse = await apiClient.getCollections();
      const collections = collectionsResponse.data || [];
      const targetCollection = collections.find((col: any) => col.tier === collectionId);
      
      if (!targetCollection) {
        setError(`Collection '${collectionId}' not found`);
        return;
      }
      
      // Update or create phases for this collection
      for (const phase of phases) {
        if (phase.startTime && phase.endTime && phase.isActive) {
          try {
            const phaseData = {
              collection_id: targetCollection.id,
              name: phase.name,
              type: phase.id.toUpperCase(),
              start_time: phase.startTime.toISOString(),
              end_time: phase.endTime.toISOString(),
              is_active: phase.isActive,
              max_mint_per_wallet: phase.maxMints,
              price_override: phase.price,
              whitelist_required: phase.requiresWhitelist
            };
            
            // Try to find existing phase to update, otherwise create new one
            const existingPhasesResponse = await apiClient.getPhases(targetCollection.id);
            const existingPhases = existingPhasesResponse.data || [];
            const existingPhase = existingPhases.find((ep: any) => ep.type === phase.id.toUpperCase());
            
            if (existingPhase) {
              await apiClient.updatePhase(existingPhase.id, phaseData);
            } else {
              await apiClient.createPhase(phaseData);
            }
          } catch (error) {
            console.error(`Error updating phase ${phase.id}:`, error);
          }
        }
      }
      
      // Refresh data
      loadPhaseConfigurations();
    } catch (error) {
      console.error('Error saving phase configuration:', error);
      setError('Failed to save phase configuration');
    }
  };

  // Update phase configuration
  const updatePhase = async (phaseId: string, updates: Partial<PhaseConfiguration>) => {
    if (!checkPermission('configure', 'phases')) {
      setError('Insufficient permissions for phase configuration');
      return;
    }

    const schedule = phaseSchedules.find(s => s.collection === selectedCollection);
    if (!schedule) return;

    const updatedPhases = schedule.phases.map(phase =>
      phase.id === phaseId ? { ...phase, ...updates } : phase
    );

    await savePhaseConfiguration(selectedCollection, updatedPhases);

    logSecurityEvent({
      type: 'admin_action',
      details: {
        action: 'phase_update',
        collection: selectedCollection,
        phase: phaseId,
        updates
      },
      severity: 'medium'
    });

    setSuccess(`${phaseId.toUpperCase()} phase updated for ${selectedCollection}`);
  };

  // Activate phase immediately
  const activatePhase = async (phaseId: string) => {
    if (!checkPermission('configure', 'phases')) {
      setError('Insufficient permissions for phase activation');
      return;
    }

    const schedule = phaseSchedules.find(s => s.collection === selectedCollection);
    if (!schedule) return;

    const now = new Date();
    const updatedPhases = schedule.phases.map(phase => ({
      ...phase,
      isActive: phase.id === phaseId,
      startTime: phase.id === phaseId ? now : phase.startTime,
      endTime: phase.id === phaseId && !phase.endTime ? 
        new Date(now.getTime() + 24 * 60 * 60 * 1000) : phase.endTime // 24 hours if no end time
    }));

    await savePhaseConfiguration(selectedCollection, updatedPhases);

    logSecurityEvent({
      type: 'admin_action',
      details: {
        action: 'phase_activate',
        collection: selectedCollection,
        phase: phaseId
      },
      severity: 'high'
    });

    setSuccess(`${phaseId.toUpperCase()} phase activated for ${selectedCollection}`);
    
    // Dispatch event for other components to update
    window.dispatchEvent(new CustomEvent('admin-phase-update', { 
      detail: { collection: selectedCollection, phase: phaseId } 
    }));
  };

  // Bulk phase management
  const applyPhaseToAllCollections = (phase: PhaseConfiguration) => {
    if (!checkPermission('configure', 'phases')) {
      setError('Insufficient permissions for bulk phase configuration');
      return;
    }

    setIsUpdating(true);

    try {
      Object.keys(CANDY_MACHINE_CONFIGS).forEach(collectionId => {
        const id = collectionId as CollectionType;
        const schedule = phaseSchedules.find(s => s.collection === id);
        if (!schedule) return;

        const updatedPhases = schedule.phases.map(p =>
          p.id === phase.id ? { ...phase } : p
        );

        savePhaseConfiguration(id, updatedPhases);
      });

      logSecurityEvent({
        type: 'admin_action',
        details: {
          action: 'bulk_phase_update',
          phase: phase.id,
          updates: phase
        },
        severity: 'high'
      });

      setSuccess(`${phase.id.toUpperCase()} phase applied to all collections`);
    } catch (error: any) {
      setError(`Bulk update failed: ${error.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  // PRODUCTION PHASE TRANSITION CONTROLS
  
  // End current phase and start next
  const endCurrentPhase = async (collection: CollectionType) => {
    if (!checkPermission('configure', 'phases')) {
      setError('Insufficient permissions for phase transitions');
      return;
    }

    try {
      setIsUpdating(true);
      
      const response = await fetch('/api/admin/end-phase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collection })
      });
      
      const result = await response.json();
      
      if (result.success) {
        setSuccess(result.message);
        await loadPhaseConfigurations(); // Refresh data
        
        logSecurityEvent({
          type: 'admin_action',
          details: {
            action: 'end_phase',
            collection,
            result: result.data
          },
          severity: 'high'
        });
      } else {
        setError(result.error || 'Failed to end phase');
      }
    } catch (error) {
      console.error('End phase error:', error);
      setError('Failed to end current phase');
    } finally {
      setIsUpdating(false);
    }
  };

  // Restart phases to GTD
  const restartPhases = async (collection: CollectionType) => {
    if (!checkPermission('configure', 'phases')) {
      setError('Insufficient permissions for phase restart');
      return;
    }

    try {
      setIsUpdating(true);
      
      const response = await fetch('/api/admin/restart-phases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collection })
      });
      
      const result = await response.json();
      
      if (result.success) {
        setSuccess(result.message);
        await loadPhaseConfigurations(); // Refresh data
        
        logSecurityEvent({
          type: 'admin_action',
          details: {
            action: 'restart_phases',
            collection,
            result: result.data
          },
          severity: 'high'
        });
      } else {
        setError(result.error || 'Failed to restart phases');
      }
    } catch (error) {
      console.error('Restart phases error:', error);
      setError('Failed to restart phases');
    } finally {
      setIsUpdating(false);
    }
  };

  // Extend current phase - Enhanced with real-time updates
  const extendPhase = async (collection: CollectionType, extensionMinutes: number) => {
    if (!checkPermission('configure', 'phases')) {
      setError('Insufficient permissions for phase extension');
      return;
    }

    try {
      setIsUpdating(true);
      setError(null);
      
      const response = await fetch('/api/admin/extend-phase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collection, extension_minutes: extensionMinutes })
      });
      
      const result = await response.json();
      
      if (result.success) {
        // Show success message with extension details
        const hours = Math.floor(extensionMinutes / 60);
        const minutes = extensionMinutes % 60;
        const timeStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
        
        setSuccess(`✅ ${collection.toUpperCase()} phase extended by ${timeStr}! New end time: ${
          new Date(result.data.new_effective_end_time).toLocaleString()
        }`);
        
        // Immediate data refresh
        await loadPhaseConfigurations();
        
        // Trigger real-time update event for other components
        window.dispatchEvent(new CustomEvent('admin-phase-extension', { 
          detail: { 
            collection, 
            extension_minutes: extensionMinutes,
            new_end_time: result.data.new_effective_end_time,
            phase: result.data.phase
          } 
        }));
        
        logSecurityEvent({
          type: 'admin_action',
          details: {
            action: 'extend_phase',
            collection,
            extension_minutes: extensionMinutes,
            result: result.data
          },
          severity: 'medium'
        });
      } else {
        setError(`Failed to extend phase: ${result.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Extend phase error:', error);
      setError('Network error: Failed to extend phase');
    } finally {
      setIsUpdating(false);
    }
  };

  // Emergency phase control - Enhanced
  const emergencyPhaseStop = async () => {
    if (!checkPermission('execute', 'emergency')) {
      setError('Insufficient permissions for emergency actions');
      return;
    }

    const reason = prompt('Enter reason for emergency stop (required):');
    if (!reason || reason.trim().length === 0) {
      setError('Emergency stop requires a reason');
      return;
    }

    try {
      setIsUpdating(true);
      
      const response = await fetch('/api/admin/emergency-stop-phases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason.trim() })
      });
      
      const result = await response.json();
      
      if (result.success) {
        setSuccess(result.message);
        await loadPhaseConfigurations(); // Refresh data
        
        logSecurityEvent({
          type: 'emergency',
          details: { 
            action: 'emergency_phase_stop',
            reason: reason.trim(),
            result: result.data
          },
          severity: 'critical'
        });
      } else {
        setError(result.error || 'Emergency stop failed');
      }
    } catch (error) {
      console.error('Emergency stop error:', error);
      setError('Emergency stop failed');
    } finally {
      setIsUpdating(false);
    }
  };

  // Initialize component
  useEffect(() => {
    loadPhaseConfigurations();

    // Set up periodic updates
    const interval = setInterval(() => {
      loadPhaseConfigurations();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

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

  // Format time remaining
  const formatTimeRemaining = (milliseconds: number): string => {
    if (milliseconds <= 0) return 'Now';
    
    const days = Math.floor(milliseconds / (1000 * 60 * 60 * 24));
    const hours = Math.floor((milliseconds % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((milliseconds % (1000 * 60 * 60)) / (1000 * 60));
    
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  // Format date time
  const formatDateTime = (date: Date | null): string => {
    return date ? date.toLocaleString() : 'Not set';
  };

  // Get phase status color
  const getPhaseStatusColor = (phase: PhaseConfiguration, isCurrentPhase: boolean): string => {
    if (!phase.isActive) return 'bg-gray-600 text-gray-300';
    if (isCurrentPhase) return 'bg-green-600 text-white';
    if (phase.startTime && new Date() < phase.startTime) return 'bg-yellow-600 text-white';
    return 'bg-blue-600 text-white';
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  const selectedSchedule = phaseSchedules.find(s => s.collection === selectedCollection);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Phase Management</h1>
          <p className="text-gray-400 mt-1">
            Configure GTD, FCFS, and Public mint phases for collections
          </p>
        </div>

        <div className="flex space-x-4">
          <button
            onClick={emergencyPhaseStop}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-semibold"
          >
            🚨 Emergency Stop All Phases
          </button>
          
          <select
            value={selectedCollection}
            onChange={(e) => setSelectedCollection(e.target.value as CollectionType)}
            className="px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white"
          >
            {Object.entries(CANDY_MACHINE_CONFIGS).map(([id, config]) => (
              <option key={id} value={id}>
                {config.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Phase Overview for Selected Collection */}
      {selectedSchedule && (
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-white">
              {CANDY_MACHINE_CONFIGS[selectedCollection].name} Phase Status
            </h2>
            
            <div className="text-right">
              {selectedSchedule.currentPhase ? (
                <div>
                  <p className="text-green-400 font-semibold">
                    Currently: {selectedSchedule.currentPhase.toUpperCase()}
                  </p>
                  {selectedSchedule.nextPhase && (
                    <p className="text-gray-400 text-sm">
                      Next: {selectedSchedule.nextPhase.toUpperCase()} in {formatTimeRemaining(selectedSchedule.timeToNext)}
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <p className="text-gray-400">No active phase</p>
                  {selectedSchedule.nextPhase && (
                    <p className="text-yellow-400 text-sm">
                      Next: {selectedSchedule.nextPhase.toUpperCase()} in {formatTimeRemaining(selectedSchedule.timeToNext)}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Phase Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {selectedSchedule.phases.map((phase) => {
              const isCurrentPhase = selectedSchedule.currentPhase === phase.id;
              const config = CANDY_MACHINE_CONFIGS[selectedCollection];
              const phasePrice = config.price * (1 - phase.discount / 100);
              
              return (
                <div key={phase.id} className="bg-gray-700 rounded-lg p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-white font-bold text-lg">{phase.name}</h3>
                      <p className="text-gray-400 text-sm">{phase.description}</p>
                    </div>
                    
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      getPhaseStatusColor(phase, isCurrentPhase)
                    }`}>
                      {isCurrentPhase ? 'ACTIVE' : 
                       phase.isActive ? 'SCHEDULED' : 'INACTIVE'}
                    </span>
                  </div>

                  {/* Phase Details */}
                  <div className="space-y-3 mb-4">
                    <div className="flex justify-between">
                      <span className="text-gray-400 text-sm">Price:</span>
                      <span className="text-white font-semibold">
                        {phasePrice.toFixed(4)} SOL
                        {phase.discount > 0 && (
                          <span className="text-green-400 text-xs ml-1">(-{phase.discount}%)</span>
                        )}
                      </span>
                    </div>
                    
                    <div className="flex justify-between">
                      <span className="text-gray-400 text-sm">Max Mints:</span>
                      <span className="text-white">{phase.maxMints} per wallet</span>
                    </div>
                    
                    <div className="flex justify-between">
                      <span className="text-gray-400 text-sm">Whitelist:</span>
                      <span className={`text-sm font-medium ${
                        phase.requiresWhitelist ? 'text-yellow-400' : 'text-gray-400'
                      }`}>
                        {phase.requiresWhitelist ? 'Required' : 'Not Required'}
                      </span>
                    </div>

                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-400">Start:</span>
                        <span className="text-gray-300">{formatDateTime(phase.startTime)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">End:</span>
                        <span className="text-gray-300">{formatDateTime(phase.endTime)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Phase Actions */}
                  <div className="space-y-3">
                    {/* Primary Action - Context Sensitive */}
                    <button
                      onClick={() => activatePhase(phase.id)}
                      disabled={isCurrentPhase || isUpdating}
                      className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white py-2 px-4 rounded-lg font-medium"
                    >
                      {isCurrentPhase ? 'Currently Active' : 'Activate Now'}
                    </button>
                    
                    {/* Phase Transition Controls */}
                    {isCurrentPhase && (
                      <div className="bg-yellow-900 bg-opacity-30 rounded-lg p-3 border border-yellow-600">
                        <p className="text-yellow-300 text-xs mb-2 font-medium">Phase Transition Controls</p>
                        <div className="space-y-2">
                          <button
                            onClick={() => endCurrentPhase(selectedCollection)}
                            disabled={isUpdating}
                            className="w-full bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 text-white py-1.5 px-3 rounded text-sm font-medium"
                          >
                            End Phase & Start Next
                          </button>
                          
                          <div className="grid grid-cols-2 gap-2">
                            <div className="relative">
                              <button
                                onClick={() => {
                                  const extendButton = document.getElementById(`extend-menu-${phase.id}`);
                                  if (extendButton) {
                                    extendButton.style.display = extendButton.style.display === 'block' ? 'none' : 'block';
                                  }
                                }}
                                disabled={isUpdating}
                                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white py-1 px-2 rounded text-xs font-medium"
                              >
                                Extend ⏱️
                              </button>
                              
                              {/* Extension Time Picker Dropdown */}
                              <div
                                id={`extend-menu-${phase.id}`}
                                className="absolute top-8 left-0 w-48 bg-gray-800 border border-gray-600 rounded-lg shadow-lg z-10 p-3"
                                style={{ display: 'none' }}
                              >
                                <p className="text-white text-xs font-medium mb-2">Extend Phase Duration</p>
                                <div className="space-y-2">
                                  {/* Quick Extension Options */}
                                  <button
                                    onClick={() => {
                                      extendPhase(selectedCollection, 30);
                                      document.getElementById(`extend-menu-${phase.id}`)!.style.display = 'none';
                                    }}
                                    className="w-full bg-green-600 hover:bg-green-700 text-white py-1 px-2 rounded text-xs"
                                  >
                                    +30 minutes
                                  </button>
                                  
                                  <button
                                    onClick={() => {
                                      extendPhase(selectedCollection, 60);
                                      document.getElementById(`extend-menu-${phase.id}`)!.style.display = 'none';
                                    }}
                                    className="w-full bg-green-600 hover:bg-green-700 text-white py-1 px-2 rounded text-xs"
                                  >
                                    +1 hour
                                  </button>
                                  
                                  <button
                                    onClick={() => {
                                      extendPhase(selectedCollection, 120);
                                      document.getElementById(`extend-menu-${phase.id}`)!.style.display = 'none';
                                    }}
                                    className="w-full bg-green-600 hover:bg-green-700 text-white py-1 px-2 rounded text-xs"
                                  >
                                    +2 hours
                                  </button>
                                  
                                  <button
                                    onClick={() => {
                                      extendPhase(selectedCollection, 360);
                                      document.getElementById(`extend-menu-${phase.id}`)!.style.display = 'none';
                                    }}
                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-1 px-2 rounded text-xs"
                                  >
                                    +6 hours
                                  </button>
                                  
                                  <button
                                    onClick={() => {
                                      extendPhase(selectedCollection, 720);
                                      document.getElementById(`extend-menu-${phase.id}`)!.style.display = 'none';
                                    }}
                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-1 px-2 rounded text-xs"
                                  >
                                    +12 hours
                                  </button>
                                  
                                  {/* Custom Extension */}
                                  <div className="border-t border-gray-700 pt-2">
                                    <input
                                      type="number"
                                      placeholder="Custom minutes"
                                      min="1"
                                      max="1440"
                                      id={`custom-extend-${phase.id}`}
                                      className="w-full bg-gray-700 text-white text-xs py-1 px-2 rounded mb-1"
                                    />
                                    <button
                                      onClick={() => {
                                        const input = document.getElementById(`custom-extend-${phase.id}`) as HTMLInputElement;
                                        const minutes = parseInt(input.value);
                                        if (minutes && !isNaN(minutes) && minutes > 0) {
                                          extendPhase(selectedCollection, minutes);
                                          document.getElementById(`extend-menu-${phase.id}`)!.style.display = 'none';
                                          input.value = '';
                                        } else {
                                          alert('Please enter a valid number of minutes');
                                        }
                                      }}
                                      className="w-full bg-purple-600 hover:bg-purple-700 text-white py-1 px-2 rounded text-xs"
                                    >
                                      Custom Extend
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                            
                            <button
                              onClick={() => {
                                if (window.confirm(`Restart ${selectedCollection} phases to GTD?`)) {
                                  restartPhases(selectedCollection);
                                }
                              }}
                              disabled={isUpdating}
                              className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white py-1 px-2 rounded text-xs font-medium"
                            >
                              Restart
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {/* Standard Controls */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => updatePhase(phase.id, { 
                          isActive: !phase.isActive 
                        })}
                        className={`py-1 px-3 rounded text-sm font-medium ${
                          phase.isActive 
                            ? 'bg-red-600 hover:bg-red-700 text-white'
                            : 'bg-green-600 hover:bg-green-700 text-white'
                        }`}
                      >
                        {phase.isActive ? 'Disable' : 'Enable'}
                      </button>
                      
                      <button
                        onClick={() => applyPhaseToAllCollections(phase)}
                        disabled={isUpdating}
                        className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white py-1 px-3 rounded text-sm font-medium"
                      >
                        Apply to All
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Production Phase Status Dashboard */}
      <div className="bg-gray-800 rounded-lg p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white">Production Phase Status</h2>
          
          <div className="flex space-x-3">
            <button
              onClick={() => loadPhaseConfigurations()}
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg font-medium flex items-center"
            >
              🔄 Refresh Status
            </button>
            
            <button
              onClick={() => {
                const selectedColl = selectedCollection;
                if (window.confirm(`Initialize phase timing for ${selectedColl}?`)) {
                  // Call initialization API
                  fetch(`/api/admin/initialize-phases/${selectedColl}`, { method: 'POST' })
                    .then(res => res.json())
                    .then(result => {
                      if (result.success) {
                        setSuccess(`Phases initialized for ${selectedColl}`);
                        loadPhaseConfigurations();
                      } else {
                        setError(result.error || 'Failed to initialize phases');
                      }
                    })
                    .catch(err => setError('Network error during initialization'));
                }
              }}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium"
            >
              🚀 Initialize Phases
            </button>
          </div>
        </div>
        
        {/* Real-time Phase Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Object.entries(CANDY_MACHINE_CONFIGS).map(([collectionId, config]) => {
            const schedule = phaseSchedules.find(s => s.collection === collectionId);
            const activePhase = schedule?.phases.find(p => p.isActive);
            const nextPhase = activePhase ? phaseSchedules.find(s => s.collection === collectionId)?.nextPhase : null;
            
            return (
              <div key={collectionId} className="bg-gray-700 rounded-lg p-4 border-l-4 border-purple-500">
                <div className="flex justify-between items-start mb-3">
                  <h3 className="font-semibold text-white text-sm">{config.name}</h3>
                  <div className={`w-3 h-3 rounded-full ${
                    activePhase ? 'bg-green-400' : 'bg-gray-500'
                  }`}></div>
                </div>
                
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Current:</span>
                    <span className="text-white font-medium">
                      {activePhase?.name || 'None'}
                    </span>
                  </div>
                  
                  {activePhase && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Ends:</span>
                      <span className="text-yellow-300 font-medium">
                        {activePhase.endTime ? 
                          formatDateTime(activePhase.endTime).split(' ')[1] : 
                          'Not set'
                        }
                      </span>
                    </div>
                  )}
                  
                  <div className="flex justify-between">
                    <span className="text-gray-400">Next:</span>
                    <span className="text-blue-300">
                      {nextPhase || 'None'}
                    </span>
                  </div>
                </div>
                
                {/* Quick Actions */}
                <div className="mt-3 flex space-x-1">
                  <button
                    onClick={() => setSelectedCollection(collectionId as CollectionType)}
                    className="flex-1 bg-gray-600 hover:bg-gray-500 text-white py-1 px-2 rounded text-xs"
                  >
                    Select
                  </button>
                  
                  {activePhase && (
                    <button
                      onClick={() => endCurrentPhase(collectionId as CollectionType)}
                      disabled={isUpdating}
                      className="flex-1 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-500 text-white py-1 px-2 rounded text-xs"
                    >
                      End
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        
        {/* Global Controls */}
        <div className="mt-6 pt-6 border-t border-gray-700">
          <div className="flex justify-between items-center">
            <div className="text-sm text-gray-400">
              Emergency Controls - Use with extreme caution
            </div>
            
            <div className="space-x-3">
              <button
                onClick={() => {
                  if (window.confirm('Initialize phases for ALL collections? This will create default phase timing entries.')) {
                    fetch('/api/admin/initialize-all-phases', { method: 'POST' })
                      .then(res => res.json())
                      .then(result => {
                        if (result.success) {
                          setSuccess('All collections initialized');
                          loadPhaseConfigurations();
                        } else {
                          setError(result.error || 'Failed to initialize all phases');
                        }
                      })
                      .catch(err => setError('Network error during initialization'));
                  }
                }}
                className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg font-medium"
              >
                🔧 Initialize All Collections
              </button>
              
              <button
                onClick={emergencyPhaseStop}
                disabled={isUpdating}
                className="bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg font-medium"
              >
                🚨 Emergency Stop All Phases
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Phase Configuration Panel */}
      {selectedSchedule && (
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-bold text-white mb-6">Configure Phases</h2>
          
          <div className="space-y-6">
            {selectedSchedule.phases.map((phase) => (
              <div key={phase.id} className="bg-gray-700 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-white mb-4">{phase.name} Settings</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Max Mints per Wallet
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={phase.maxMints}
                      onChange={(e) => updatePhase(phase.id, { 
                        maxMints: parseInt(e.target.value) || 1 
                      })}
                      className="w-full px-3 py-2 bg-gray-600 border border-gray-500 rounded text-white"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Discount (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={phase.discount}
                      onChange={(e) => updatePhase(phase.id, { 
                        discount: parseFloat(e.target.value) || 0 
                      })}
                      className="w-full px-3 py-2 bg-gray-600 border border-gray-500 rounded text-white"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Start Time
                    </label>
                    <input
                      type="datetime-local"
                      value={phase.startTime ? phase.startTime.toISOString().slice(0, -8) : ''}
                      onChange={(e) => updatePhase(phase.id, { 
                        startTime: e.target.value ? new Date(e.target.value) : null 
                      })}
                      className="w-full px-3 py-2 bg-gray-600 border border-gray-500 rounded text-white"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      End Time
                    </label>
                    <input
                      type="datetime-local"
                      value={phase.endTime ? phase.endTime.toISOString().slice(0, -8) : ''}
                      onChange={(e) => updatePhase(phase.id, { 
                        endTime: e.target.value ? new Date(e.target.value) : null 
                      })}
                      className="w-full px-3 py-2 bg-gray-600 border border-gray-500 rounded text-white"
                    />
                  </div>
                </div>

                <div className="mt-4 flex items-center space-x-6">
                  <label className="flex items-center text-gray-300">
                    <input
                      type="checkbox"
                      checked={phase.requiresWhitelist}
                      onChange={(e) => updatePhase(phase.id, { 
                        requiresWhitelist: e.target.checked 
                      })}
                      className="mr-2"
                    />
                    Requires Whitelist
                  </label>
                  
                  <label className="flex items-center text-gray-300">
                    <input
                      type="checkbox"
                      checked={phase.isActive}
                      onChange={(e) => updatePhase(phase.id, { 
                        isActive: e.target.checked 
                      })}
                      className="mr-2"
                    />
                    Phase Enabled
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Phase Schedule Overview */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-6">All Collections Phase Schedule</h2>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="pb-3 text-gray-400 font-medium">Collection</th>
                <th className="pb-3 text-gray-400 font-medium">Current Phase</th>
                <th className="pb-3 text-gray-400 font-medium">Next Phase</th>
                <th className="pb-3 text-gray-400 font-medium">Time to Next</th>
                <th className="pb-3 text-gray-400 font-medium">Active Phases</th>
              </tr>
            </thead>
            <tbody>
              {phaseSchedules.map((schedule) => (
                <tr key={schedule.collection} className="border-b border-gray-700">
                  <td className="py-3 text-white font-medium">
                    {CANDY_MACHINE_CONFIGS[schedule.collection].name}
                  </td>
                  <td className="py-3">
                    {schedule.currentPhase ? (
                      <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">
                        {schedule.currentPhase.toUpperCase()}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-sm">None</span>
                    )}
                  </td>
                  <td className="py-3">
                    {schedule.nextPhase ? (
                      <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-medium">
                        {schedule.nextPhase.toUpperCase()}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-sm">None</span>
                    )}
                  </td>
                  <td className="py-3 text-gray-300">
                    {schedule.timeToNext > 0 ? formatTimeRemaining(schedule.timeToNext) : '-'}
                  </td>
                  <td className="py-3">
                    <span className="text-white">
                      {schedule.phases.filter(p => p.isActive).length}/3
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
    </div>
  );
};