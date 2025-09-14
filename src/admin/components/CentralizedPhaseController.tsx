// Centralized Phase Controller - Admin controls for real-time phase management
// Fixes timing control issues and provides single source of truth management

import React, { useState, useEffect } from 'react';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { usePhaseData } from '../../hooks/usePhaseData';
import { CANDY_MACHINE_CONFIGS, CollectionType } from '../../config/candy-machines';
import { apiClient } from '../../services/apiClient';

export const CentralizedPhaseController: React.FC = () => {
  const { checkPermission, logSecurityEvent } = useAdminAuth();
  const phaseData = usePhaseData('common');
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  const [expandedPhase, setExpandedPhase] = useState<'GTD' | 'FCFS' | 'PUBLIC' | null>(null);

  // Show success message
  const showSuccess = (message: string) => {
    setSuccess(message);
    setTimeout(() => setSuccess(null), 3000);
  };

  // Show error message
  const showError = (message: string) => {
    setError(message);
    setTimeout(() => setError(null), 5000);
  };

  // Admin function: Start specific phase
  const startPhase = async (phaseName: 'GTD' | 'FCFS' | 'PUBLIC') => {
    if (!checkPermission('manage', 'phases')) {
      showError('Insufficient permissions for phase management');
      return;
    }

    const hours = prompt(`Start ${phaseName} phase for how many hours?`, '24');
    if (!hours || isNaN(Number(hours)) || Number(hours) <= 0) {
      return;
    }

    try {
      await apiClient.request(`/api/admin/phases/start/${phaseName}`, {
        method: 'POST',
        body: JSON.stringify({ duration_hours: Number(hours) })
      });
      
      logSecurityEvent({
        type: 'admin_action',
        details: { action: 'phase_started', phase: phaseName, duration: Number(hours) },
        severity: 'high'
      });

      showSuccess(`${phaseName} phase started for ${hours} hours`);
    } catch (err: any) {
      showError(`Failed to start ${phaseName} phase: ${err.message}`);
    }
  };

  // Admin function: Extend current phase
  const extendCurrentPhase = async () => {
    if (!checkPermission('manage', 'phases')) {
      showError('Insufficient permissions for phase management');
      return;
    }

    const hours = prompt('Extend current phase by how many hours?', '6');
    if (!hours || isNaN(Number(hours))) {
      return;
    }

    try {
      await apiClient.request('/api/admin/phases/extend', {
        method: 'POST',
        body: JSON.stringify({ extension_hours: Number(hours) })
      });
      
      logSecurityEvent({
        type: 'admin_action',
        details: { action: 'phase_extended', phase: phaseData.currentPhase, hours: Number(hours) },
        severity: 'medium'
      });

      showSuccess(`Current phase extended by ${hours} hours`);
    } catch (err: any) {
      showError(`Failed to extend phase: ${err.message}`);
    }
  };

  // Admin function: Set specific phase duration
  const setPhaseDuration = async (phaseName: 'GTD' | 'FCFS' | 'PUBLIC') => {
    if (!checkPermission('manage', 'phases')) {
      showError('Insufficient permissions for phase management');
      return;
    }

    const hours = prompt(`Set ${phaseName} phase duration to how many hours?`, '24');
    if (!hours || isNaN(Number(hours)) || Number(hours) <= 0) {
      return;
    }

    try {
      await apiClient.request(`/api/admin/phases/duration/${phaseName}`, {
        method: 'POST',
        body: JSON.stringify({ duration_hours: Number(hours) })
      });
      
      logSecurityEvent({
        type: 'admin_action',
        details: { action: 'phase_duration_set', phase: phaseName, hours: Number(hours) },
        severity: 'medium'
      });

      showSuccess(`${phaseName} phase duration set to ${hours} hours`);
    } catch (err: any) {
      showError(`Failed to set phase duration: ${err.message}`);
    }
  };

  // Admin function: Emergency pause
  const toggleEmergencyPause = async () => {
    if (!checkPermission('execute', 'emergency')) {
      showError('Insufficient permissions for emergency actions');
      return;
    }

    // Emergency pause functionality to be implemented with backend API
    try {
      const action = false ? 'resume' : 'pause';
      const reason = action === 'pause' ? prompt('Emergency pause reason:') : null;
      
      if (action === 'pause' && !reason) return;
      
      await apiClient.request('/api/admin/emergency', {
        method: 'POST',
        body: JSON.stringify({ action, reason })
      });
      showSuccess(`Platform ${action === 'pause' ? 'paused' : 'resumed'} successfully`);
    } catch (err: any) {
      showError(`Failed to ${false ? 'resume' : 'pause'} platform: ${err.message}`);
    }
  };

  // Reset all phase timing
  const resetPhasing = async () => {
    if (!checkPermission('manage', 'phases')) {
      showError('Insufficient permissions for phase management');
      return;
    }

    if (!window.confirm('Reset all phase timing to defaults? This will affect all collections.')) {
      return;
    }

    try {
      await apiClient.request('/api/admin/phases/reset', {
        method: 'POST'
      });
      
      logSecurityEvent({
        type: 'admin_action',
        details: { action: 'phase_reset' },
        severity: 'critical'
      });

      showSuccess('Phase timing reset to defaults');
    } catch (err: any) {
      showError(`Failed to reset phasing: ${err.message}`);
    }
  };

  if (isLoading || phaseData.isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  // DEPLOYMENT FIX: Component will be restored in Task 2
  return (
    <div className="bg-yellow-900 border border-yellow-700 rounded-lg p-6">
      <h2 className="text-xl font-bold text-yellow-200">Phase Controller Temporarily Disabled</h2>
      <p className="text-yellow-300 mt-2">
        This component will be restored in Task 2 with the new UnifiedPhaseService integration.
      </p>
      
      {/* Show current phase data from hook */}
      {phaseData && (
        <div className="mt-4 p-4 bg-yellow-800 rounded">
          <h3 className="text-yellow-200 font-semibold">Current Phase Data:</h3>
          <div>
            <p className="text-yellow-100">Phase: {phaseData.currentPhase || 'None'}</p>
            <p className="text-yellow-100">Can Mint: {phaseData.canMint ? 'Yes' : 'No'}</p>
            <p className="text-yellow-100">Price: {phaseData.currentPrice} SOL</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default CentralizedPhaseController;