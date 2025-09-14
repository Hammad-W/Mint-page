// src/components/CollectionPauseOverlay.tsx - Professional Collection-Specific Pause Overlay
import React, { useState, useEffect } from 'react';
import { Collection } from '../data/collections';
import { useApp } from '../contexts/AppProvider';
import '../styles/pause-animations.css';

interface PauseState {
  isPaused: boolean;
  pauseType: 'admin' | 'emergency' | 'phase_ended' | 'phase_not_started' | 'maintenance';
  reason: string;
  context: string;
  resumeTime?: Date | undefined;
  adminMessage?: string | undefined;
}

interface CollectionPauseOverlayProps {
  collection: Collection;
  currentTier: 'gtd' | 'fcfs' | 'public' | null;
  isActive: boolean;
  children: React.ReactNode;
  onNotifyRequest?: () => void;
}

export const CollectionPauseOverlay: React.FC<CollectionPauseOverlayProps> = ({
  collection,
  currentTier,
  isActive,
  children,
  onNotifyRequest
}) => {
  const { state, isCollectionPaused } = useApp();
  const [pauseState, setPauseState] = useState<PauseState>({
    isPaused: false,
    pauseType: 'admin',
    reason: '',
    context: ''
  });
  const [notificationRequested, setNotificationRequested] = useState(false);

  // Check pause state using centralized AppProvider
  useEffect(() => {
    const checkPauseState = () => {
      // Use single source of truth from AppProvider
      const isCollectionPausedState = isCollectionPaused(collection.id);
      const isEmergencyPausedState = state.isEmergencyPaused;
      const isPausedState = state.isPaused;
      
      // Check if phase has ended or not started
      const now = new Date();
      let phaseStatus = 'active';
      let nextPhaseStart: Date | null = null;

      if (!currentTier) {
        // Check if we're between phases
        const fcfsStart = collection.tiers.fcfs.startTime;
        const publicStart = collection.tiers.public.startTime;
        
        if (fcfsStart && now < fcfsStart) {
          phaseStatus = 'not_started';
          nextPhaseStart = fcfsStart;
        } else if (publicStart && now < publicStart) {
          phaseStatus = 'not_started';
          nextPhaseStart = publicStart;
        } else {
          phaseStatus = 'ended';
        }
      }

      // Determine pause state using centralized source
      if (isEmergencyPausedState) {
        setPauseState({
          isPaused: true,
          pauseType: 'emergency',
          reason: 'Emergency Pause Active',
          context: 'All minting has been temporarily suspended for security reasons. Our team is working to resolve any issues.',
          adminMessage: 'Platform-wide emergency pause initiated by administrators.'
        });
      } else if (isPausedState) {
        setPauseState({
          isPaused: true,
          pauseType: 'maintenance',
          reason: 'Platform Maintenance',
          context: 'Platform is temporarily paused for maintenance.',
          resumeTime: new Date(Date.now() + 2 * 60 * 60 * 1000) // 2 hours from now
        });
      } else if (isCollectionPausedState) {
        setPauseState({
          isPaused: true,
          pauseType: 'admin',
          reason: 'Collection Paused',
          context: `The ${collection.rarity} collection has been temporarily paused by administrators.`,
          adminMessage: 'Collection temporarily paused by administrators.'
        });
      } else if (phaseStatus === 'not_started') {
        setPauseState({
          isPaused: true,
          pauseType: 'phase_not_started',
          reason: 'Phase Not Started',
          context: `The next minting phase will begin soon. Stay tuned for updates.`,
          resumeTime: nextPhaseStart || undefined
        });
      } else if (phaseStatus === 'ended') {
        setPauseState({
          isPaused: true,
          pauseType: 'phase_ended',
          reason: 'Minting Phase Ended',
          context: `The current minting phase for ${collection.rarity} has concluded. Check back for future phases.`
        });
      } else {
        setPauseState({
          isPaused: false,
          pauseType: 'admin',
          reason: '',
          context: ''
        });
      }
    };

    checkPauseState();
  }, [collection, currentTier, state.isPaused, state.isEmergencyPaused, isCollectionPaused]);

  // Load notification state
  useEffect(() => {
    const notificationKey = `vntg_notify_${collection.id}`;
    setNotificationRequested(localStorage.getItem(notificationKey) === 'true');
  }, [collection.id]);

  const handleNotifyRequest = () => {
    const notificationKey = `vntg_notify_${collection.id}`;
    localStorage.setItem(notificationKey, 'true');
    setNotificationRequested(true);
    
    if (onNotifyRequest) {
      onNotifyRequest();
    }
    
    // Show success message
    alert('✅ You\'ll be notified when minting resumes for this collection!');
  };

  const getPauseIcon = () => {
    switch (pauseState.pauseType) {
      case 'emergency':
        return '🚨';
      case 'maintenance':
        return '🔧';
      case 'admin':
        return '⏸️';
      case 'phase_ended':
        return '🏁';
      case 'phase_not_started':
        return '⏰';
      default:
        return '⏸️';
    }
  };

  const getPauseGradient = () => {
    switch (pauseState.pauseType) {
      case 'emergency':
        return 'from-red-600 to-red-800';
      case 'maintenance':
        return 'from-blue-600 to-blue-800';
      case 'admin':
        return 'from-orange-600 to-orange-800';
      case 'phase_ended':
        return 'from-gray-600 to-gray-800';
      case 'phase_not_started':
        return 'from-purple-600 to-purple-800';
      default:
        return 'from-gray-600 to-gray-800';
    }
  };

  const formatResumeTime = (time: Date) => {
    const now = new Date();
    const diff = time.getTime() - now.getTime();
    
    if (diff <= 0) return 'Soon';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  if (!pauseState.isPaused) {
    return <>{children}</>;
  }

  return (
    <div className="relative">
      {children}
      
      {/* Pause Overlay */}
      <div className={`absolute inset-0 rounded-xl overflow-hidden pause-overlay ${
        pauseState.pauseType === 'emergency' ? 'pause-overlay-emergency' :
        pauseState.pauseType === 'maintenance' ? 'pause-overlay-maintenance' :
        pauseState.pauseType === 'admin' ? 'pause-overlay-admin' :
        'pause-overlay-phase'
      }`}>
        <div className="relative w-full h-full flex flex-col">
          {/* Animated Background Pattern */}
          <div className="absolute inset-0 opacity-20 pause-pattern"></div>
          
          {/* Content */}
          <div className="relative flex-1 flex flex-col items-center justify-center p-4 sm:p-6 text-center">
            {/* Pause Icon */}
            <div className={`mb-4 w-16 h-16 md:w-20 md:h-20 rounded-full bg-gradient-to-r ${getPauseGradient()} flex items-center justify-center text-2xl md:text-3xl shadow-lg pause-icon ${
              pauseState.pauseType === 'emergency' ? 'pause-icon-emergency' :
              pauseState.pauseType === 'maintenance' ? 'pause-icon-maintenance' :
              pauseState.pauseType === 'admin' ? 'pause-icon-admin' : ''
            }`}>
              {getPauseIcon()}
            </div>
            
            {/* Title */}
            <h3 className="text-white font-bold text-lg md:text-xl mb-2">
              {pauseState.reason}
            </h3>
            
            {/* Context */}
            <p className="text-gray-300 text-xs sm:text-sm md:text-base mb-4 max-w-xs mx-auto leading-relaxed">
              {pauseState.context}
            </p>
            
            {/* Resume Time */}
            {pauseState.resumeTime && (
              <div className="mb-4 px-3 py-2 bg-white/10 rounded-lg">
                <p className="text-gray-300 text-xs">Estimated Resume</p>
                <p className="text-white font-semibold">
                  {formatResumeTime(pauseState.resumeTime)}
                </p>
              </div>
            )}
            
            {/* Admin Message */}
            {pauseState.adminMessage && (
              <div className="mb-4 p-2 sm:p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg max-w-xs">
                <p className="text-yellow-300 text-xs font-medium">Admin Note</p>
                <p className="text-yellow-200 text-xs sm:text-sm mt-1">
                  {pauseState.adminMessage}
                </p>
              </div>
            )}
            
            {/* Action Button */}
            <div className="space-y-2 w-full max-w-xs">
              {!notificationRequested ? (
                <button
                  onClick={handleNotifyRequest}
                  className="notification-button text-white font-semibold py-2 px-4 rounded-lg shadow-lg text-sm w-full"
                >
                  🔔 Notify When Resumed
                </button>
              ) : (
                <div className="notification-set rounded-lg py-2 px-4 flex items-center justify-center space-x-2 text-green-300">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  <span className="text-sm font-medium">Notification Set</span>
                </div>
              )}
              
              {/* Secondary Info */}
              <p className="text-gray-400 text-xs text-center">
                {pauseState.pauseType === 'emergency' && 'Check official channels for updates'}
                {pauseState.pauseType === 'maintenance' && 'Expected duration: 1-2 hours'}
                {pauseState.pauseType === 'admin' && 'Follow @VNTGOfficial for updates'}
                {pauseState.pauseType === 'phase_ended' && 'Thank you for participating!'}
                {pauseState.pauseType === 'phase_not_started' && 'Join our Discord for announcements'}
              </p>
            </div>
          </div>
          
          {/* Bottom Indicator */}
          <div className={`h-1 bg-gradient-to-r ${getPauseGradient()}`}>
            <div className="h-full bg-white/30 animate-pulse"></div>
          </div>
        </div>
      </div>
    </div>
  );
};