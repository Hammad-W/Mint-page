// admin/components/EnhancedTimeSettings.tsx
// Production-ready time management with UTC storage and multi-timezone display
import React, { useState, useEffect } from 'react';
import { apiClient } from '../../services/apiClient';
import { useAdminAuth } from '../hooks/useAdminAuth';

interface PhaseTime {
  id: string;
  collection_id: string;
  phase_type: 'GTD' | 'FCFS' | 'PUBLIC';
  start_time: string; // UTC ISO string
  end_time: string;   // UTC ISO string
  is_active: boolean;
  price: number;
  max_per_wallet: number;
}

interface TimezoneInfo {
  name: string;
  offset: string;
  current: string;
}

const TIMEZONE_PRESETS = [
  { name: 'UTC', tz: 'UTC' },
  { name: 'New York', tz: 'America/New_York' },
  { name: 'London', tz: 'Europe/London' },
  { name: 'Mumbai', tz: 'Asia/Kolkata' },
  { name: 'Tokyo', tz: 'Asia/Tokyo' },
  { name: 'Sydney', tz: 'Australia/Sydney' }
];

export const EnhancedTimeSettings: React.FC = () => {
  const { checkPermission, logSecurityEvent } = useAdminAuth();
  const [phases, setPhases] = useState<PhaseTime[]>([]);
  const [selectedTimezone, setSelectedTimezone] = useState('Asia/Kolkata'); // Default to Indian timezone
  const [timezoneInfo, setTimezoneInfo] = useState<TimezoneInfo[]>([]);
  const [editingPhase, setEditingPhase] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Load phases from database
  const loadPhases = async () => {
    try {
      setIsLoading(true);
      const response = await apiClient.getPhases();
      
      if (!response.success) {
        throw new Error(response.error || 'Failed to load phases');
      }
      
      const phasesData = response.data || [];
      setPhases(phasesData.map(phase => ({
        id: phase.id,
        collection_id: phase.collection_id,
        phase_type: phase.phase_type,
        start_time: phase.start_time,
        end_time: phase.end_time,
        is_active: phase.is_active,
        price: phase.price,
        max_per_wallet: phase.max_per_wallet
      })));
      
      setError(null);
    } catch (error) {
      console.error('Error loading phases:', error);
      setError(`Failed to load phase data: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Update timezone info for display
  const updateTimezoneInfo = () => {
    const now = new Date();
    const info = TIMEZONE_PRESETS.map(preset => {
      const timeInZone = new Intl.DateTimeFormat('en-US', {
        timeZone: preset.tz,
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }).format(now);
      
      const offset = new Intl.DateTimeFormat('en-US', {
        timeZone: preset.tz,
        timeZoneName: 'longOffset'
      }).formatToParts(now).find(part => part.type === 'timeZoneName')?.value || '';
      
      return {
        name: preset.name,
        offset,
        current: timeInZone
      };
    });
    
    setTimezoneInfo(info);
  };

  // Format date for display in selected timezone
  const formatDateInTimezone = (utcDateString: string, timezone: string = selectedTimezone): string => {
    try {
      const date = new Date(utcDateString);
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(date).replace(',', '').replace(' ', 'T');
    } catch (error) {
      console.error('Date formatting error:', error);
      return utcDateString;
    }
  };

  // Convert local timezone date to UTC - PRODUCTION SECURE VERSION
  const convertToUTC = (localDateString: string, fromTimezone: string = selectedTimezone): string => {
    try {
      // CRITICAL FIX: Proper timezone conversion for production
      // Step 1: Parse the local datetime string
      const localDate = new Date(localDateString);
      
      // Step 2: Get timezone offset in minutes
      const tempDateInTimezone = new Date(localDate.toLocaleString('sv-SE', { timeZone: fromTimezone }));
      const tempDateInUTC = new Date(localDate.toLocaleString('sv-SE', { timeZone: 'UTC' }));
      const offsetMs = tempDateInUTC.getTime() - tempDateInTimezone.getTime();
      
      // Step 3: Apply offset to get true UTC time
      const utcTime = new Date(localDate.getTime() + offsetMs);
      
      return utcTime.toISOString();
    } catch (error) {
      console.error('CRITICAL: UTC conversion failed:', error);
      // FALLBACK: If conversion fails, return original with UTC marker
      return new Date(localDateString + 'Z').toISOString();
    }
  };

  // Update phase timing
  const updatePhaseTime = async (phaseId: string, startTime: string, endTime: string) => {
    if (!checkPermission('manage', 'phases')) {
      setError('Insufficient permissions to modify phase timing');
      return;
    }

    try {
      setIsSaving(true);
      setError(null);
      
      // Convert local times to UTC
      const utcStartTime = convertToUTC(startTime);
      const utcEndTime = convertToUTC(endTime);
      
      // Validate times
      const startDate = new Date(utcStartTime);
      const endDate = new Date(utcEndTime);
      
      if (startDate >= endDate) {
        throw new Error('Start time must be before end time');
      }
      
      if (startDate < new Date()) {
        throw new Error('Start time cannot be in the past');
      }

      // Update via API
      const response = await apiClient.updatePhase(phaseId, {
        start_time: utcStartTime,
        end_time: utcEndTime
      });

      if (!response.success) {
        throw new Error(response.error || 'Failed to update phase timing');
      }

      // Log security event
      await logSecurityEvent({
        type: 'admin_action',
        details: {
          action: 'phase_time_update',
          phase_id: phaseId,
          start_time: utcStartTime,
          end_time: utcEndTime,
          timezone: selectedTimezone
        },
        severity: 'medium'
      });

      await loadPhases();
      setEditingPhase(null);
      setSuccess('Phase timing updated successfully');
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error updating phase time:', error);
      setError(`Failed to update phase timing: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Quick actions for common timing patterns
  const applyQuickTiming = async (pattern: 'immediate' | 'tomorrow' | 'next_week') => {
    const now = new Date();
    let startTime: Date;
    let endTime: Date;

    switch (pattern) {
      case 'immediate':
        startTime = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes from now
        endTime = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours
        break;
      case 'tomorrow':
        startTime = new Date(now);
        startTime.setDate(startTime.getDate() + 1);
        startTime.setHours(10, 0, 0, 0); // 10 AM tomorrow
        endTime = new Date(startTime.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days
        break;
      case 'next_week':
        startTime = new Date(now);
        startTime.setDate(startTime.getDate() + 7);
        startTime.setHours(10, 0, 0, 0); // 10 AM next week
        endTime = new Date(startTime.getTime() + 14 * 24 * 60 * 60 * 1000); // 14 days
        break;
    }

    // Apply to all GTD phases (as example)
    const gtdPhases = phases.filter(p => p.phase_type === 'GTD');
    
    for (const phase of gtdPhases) {
      await updatePhaseTime(phase.id, startTime.toISOString(), endTime.toISOString());
    }
  };

  // Initialize component
  useEffect(() => {
    loadPhases();
    updateTimezoneInfo();
    
    // Update timezone info every minute
    const interval = setInterval(updateTimezoneInfo, 60000);
    return () => clearInterval(interval);
  }, []);

  // Group phases by collection
  const phasesByCollection = phases.reduce((acc, phase) => {
    if (!acc[phase.collection_id]) acc[phase.collection_id] = [];
    acc[phase.collection_id]?.push(phase);
    return acc;
  }, {} as Record<string, PhaseTime[]>);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Timezone Selector */}
      <div className="bg-gray-700 rounded-lg p-6">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-xl font-bold text-white mb-2">Time Zone Configuration</h2>
            <p className="text-gray-300">All times stored in UTC, displayed in your selected timezone</p>
          </div>
          
          <div className="w-64">
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Display Timezone
            </label>
            <select
              value={selectedTimezone}
              onChange={(e) => setSelectedTimezone(e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white focus:ring-2 focus:ring-purple-500"
            >
              {TIMEZONE_PRESETS.map(preset => (
                <option key={preset.tz} value={preset.tz}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Timezone Info Display */}
        <div className="mt-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {timezoneInfo.map(tz => (
            <div key={tz.name} className="bg-gray-800 rounded p-3">
              <p className="text-sm font-medium text-gray-300">{tz.name}</p>
              <p className="text-xs text-purple-400">{tz.offset}</p>
              <p className="text-sm text-white">{tz.current}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-bold text-white mb-4">Quick Timing Patterns</h3>
        <div className="flex space-x-4">
          <button
            onClick={() => applyQuickTiming('immediate')}
            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
          >
            Start Immediate (5min)
          </button>
          <button
            onClick={() => applyQuickTiming('tomorrow')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
          >
            Start Tomorrow 10AM
          </button>
          <button
            onClick={() => applyQuickTiming('next_week')}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
          >
            Start Next Week
          </button>
        </div>
      </div>

      {/* Phase Time Management */}
      <div className="space-y-4">
        {Object.entries(phasesByCollection).map(([collectionId, collectionPhases]) => (
          <div key={collectionId} className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-lg font-bold text-white mb-4 capitalize">
              {collectionId} Collection Phases
            </h3>
            
            <div className="space-y-4">
              {collectionPhases
                .sort((a, b) => {
                  const order = { 'GTD': 1, 'FCFS': 2, 'PUBLIC': 3 };
                  return order[a.phase_type] - order[b.phase_type];
                })
                .map((phase) => (
                <div key={phase.id} className="bg-gray-700 rounded-lg p-4">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center space-x-4 mb-3">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          phase.phase_type === 'GTD' ? 'bg-yellow-100 text-yellow-800' :
                          phase.phase_type === 'FCFS' ? 'bg-blue-100 text-blue-800' :
                          'bg-green-100 text-green-800'
                        }`}>
                          {phase.phase_type}
                        </span>
                        <span className={`px-2 py-1 rounded text-xs ${
                          phase.is_active ? 'bg-green-600 text-white' : 'bg-gray-600 text-gray-300'
                        }`}>
                          {phase.is_active ? 'Active' : 'Inactive'}
                        </span>
                        <span className="text-gray-300 text-sm">
                          {phase.price} SOL • Max {phase.max_per_wallet}
                        </span>
                      </div>

                      {editingPhase === phase.id ? (
                        <EditPhaseForm
                          phase={phase}
                          selectedTimezone={selectedTimezone}
                          onSave={(startTime, endTime) => updatePhaseTime(phase.id, startTime, endTime)}
                          onCancel={() => setEditingPhase(null)}
                          isSaving={isSaving}
                          formatDateInTimezone={formatDateInTimezone}
                        />
                      ) : (
                        <PhaseTimeDisplay
                          phase={phase}
                          selectedTimezone={selectedTimezone}
                          formatDateInTimezone={formatDateInTimezone}
                          onEdit={() => setEditingPhase(phase.id)}
                          canEdit={checkPermission('manage', 'phases')}
                        />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Status Messages */}
      {error && (
        <div className="bg-red-900 border border-red-700 rounded-lg p-4">
          <p className="text-red-300">{error}</p>
          <button
            onClick={() => setError(null)}
            className="text-red-400 hover:text-red-300 mt-2 text-sm underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {success && (
        <div className="bg-green-900 border border-green-700 rounded-lg p-4">
          <p className="text-green-300">{success}</p>
        </div>
      )}
    </div>
  );
};

// Phase time display component
const PhaseTimeDisplay: React.FC<{
  phase: PhaseTime;
  selectedTimezone: string;
  formatDateInTimezone: (date: string, tz?: string) => string;
  onEdit: () => void;
  canEdit: boolean;
}> = ({ phase, selectedTimezone, formatDateInTimezone, onEdit, canEdit }) => {
  
  const getPhaseStatus = () => {
    const now = new Date();
    const start = new Date(phase.start_time);
    const end = new Date(phase.end_time);
    
    if (!phase.is_active) return 'Inactive';
    if (now < start) return 'Upcoming';
    if (now >= start && now <= end) return 'Live';
    if (now > end) return 'Ended';
    return 'Unknown';
  };

  const status = getPhaseStatus();

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div>
        <p className="text-gray-400 text-xs mb-1">Start Time</p>
        <p className="text-white font-mono">
          {formatDateInTimezone(phase.start_time, selectedTimezone)}
        </p>
        <p className="text-gray-500 text-xs">
          UTC: {new Date(phase.start_time).toISOString().slice(0, 19)}
        </p>
      </div>
      
      <div>
        <p className="text-gray-400 text-xs mb-1">End Time</p>
        <p className="text-white font-mono">
          {formatDateInTimezone(phase.end_time, selectedTimezone)}
        </p>
        <p className="text-gray-500 text-xs">
          UTC: {new Date(phase.end_time).toISOString().slice(0, 19)}
        </p>
      </div>
      
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-400 text-xs mb-1">Status</p>
          <span className={`px-2 py-1 rounded text-sm font-medium ${
            status === 'Live' ? 'bg-green-600 text-white' :
            status === 'Upcoming' ? 'bg-blue-600 text-white' :
            status === 'Ended' ? 'bg-gray-600 text-gray-300' :
            'bg-yellow-600 text-white'
          }`}>
            {status}
          </span>
        </div>
        
        {canEdit && (
          <button
            onClick={onEdit}
            className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-sm transition-colors"
          >
            Edit
          </button>
        )}
      </div>
    </div>
  );
};

// Phase editing form component
const EditPhaseForm: React.FC<{
  phase: PhaseTime;
  selectedTimezone: string;
  onSave: (startTime: string, endTime: string) => Promise<void>;
  onCancel: () => void;
  isSaving: boolean;
  formatDateInTimezone: (date: string, tz?: string) => string;
}> = ({ phase, selectedTimezone, onSave, onCancel, isSaving, formatDateInTimezone }) => {
  const [startTime, setStartTime] = useState(formatDateInTimezone(phase.start_time));
  const [endTime, setEndTime] = useState(formatDateInTimezone(phase.end_time));
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSave = async () => {
    setValidationError(null);
    
    const start = new Date(startTime);
    const end = new Date(endTime);
    
    if (start >= end) {
      setValidationError('Start time must be before end time');
      return;
    }
    
    if (start < new Date()) {
      setValidationError('Start time cannot be in the past');
      return;
    }

    await onSave(startTime, endTime);
  };

  return (
    <div className="space-y-4 bg-gray-600 rounded p-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Start Time ({selectedTimezone})
          </label>
          <input
            type="datetime-local"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded text-white focus:ring-2 focus:ring-purple-500"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            End Time ({selectedTimezone})
          </label>
          <input
            type="datetime-local"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded text-white focus:ring-2 focus:ring-purple-500"
          />
        </div>
      </div>

      {validationError && (
        <p className="text-red-400 text-sm">{validationError}</p>
      )}

      <div className="flex space-x-3">
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white rounded transition-colors"
        >
          {isSaving ? 'Saving...' : 'Save Changes'}
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};