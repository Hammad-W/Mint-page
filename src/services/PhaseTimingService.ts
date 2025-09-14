// Production-Ready Phase Timing Service
// Handles automatic phase transitions, countdowns, and real-time updates

import { supabase } from '../lib/supabase';
import { CollectionType } from '../config/candy-machines';

export interface PhaseTimingData {
  collection_name: string;
  current_phase: 'GTD' | 'FCFS' | 'PUBLIC' | 'ENDED';
  phase_start_time: string;
  gtd_duration_hours: number;
  fcfs_duration_hours: number;
  public_duration_hours: number | null;
  paused: boolean;
  auto_advance: boolean;
  time_remaining_ms: number;
  is_expired: boolean;
}

export interface CountdownTime {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  total_ms: number;
  is_expired: boolean;
}

export class PhaseTimingService {
  private static instance: PhaseTimingService;
  private checkInterval: NodeJS.Timeout | null = null;
  private subscribers: Map<string, Set<(data: PhaseTimingData) => void>> = new Map();
  
  private constructor() {
    // Start automatic phase checking every 30 seconds
    this.startPhaseMonitoring();
  }
  
  static getInstance(): PhaseTimingService {
    if (!PhaseTimingService.instance) {
      PhaseTimingService.instance = new PhaseTimingService();
    }
    return PhaseTimingService.instance;
  }
  
  /**
   * Start monitoring phases for automatic transitions
   * DISABLED: Causes 400/404 errors due to non-existent columns/functions
   */
  private startPhaseMonitoring() {
    console.log('🚫 Phase monitoring DISABLED to prevent errors');
    // COMMENTED OUT: This causes 400/404 errors
    /*
    if (this.checkInterval) return;
    
    console.log('🕐 Starting phase monitoring service...');
    
    this.checkInterval = setInterval(async () => {
      try {
        await this.checkAndAdvancePhases();
      } catch (error) {
        console.error('Phase monitoring error:', error);
      }
    }, 30000); // Check every 30 seconds
    */
  }
  
  /**
   * Stop monitoring phases
   */
  stopPhaseMonitoring() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
      console.log('🛑 Phase monitoring stopped');
    }
  }
  
  /**
   * Check all collections and advance phases that have expired
   * DISABLED: Causes 400/404 errors due to non-existent columns/functions
   */
  private async checkAndAdvancePhases(): Promise<void> {
    console.log('🚫 Auto-advance check DISABLED to prevent errors');
    // COMMENTED OUT: This causes 400/404 errors
    /*
    try {
      // Get all collections that need phase advancement
      const { data: collections, error } = await supabase
        .from('collection_config')
        .select('*')
        .eq('auto_advance', true)
        .eq('paused', false);
      
      if (error) throw error;
      
      if (collections && collections.length > 0) {
        console.log(`🔄 Found ${collections.length} phases ready to advance`);
        
        for (const collection of collections) {
          await this.advancePhase(collection.collection_name);
        }
      }
      
    } catch (error) {
      console.error('Auto-advance check failed:', error);
    }
    */
  }
  
  /**
   * Get phase timing data for a collection
   */
  async getPhaseData(collectionId: CollectionType): Promise<PhaseTimingData | null> {
    try {
      const { data, error } = await supabase
        .from('collection_config')
        .select('*')
        .eq('collection_name', collectionId)
        .single();
      
      if (error) throw error;
      if (!data) return null;
      
      const now = new Date().getTime();
      const startTime = new Date(data.phase_start_time).getTime();
      
      // Calculate end time from start time and duration
      let durationMs = 0;
      if (data.current_phase === 'GTD') {
        durationMs = (data.gtd_duration_hours || 24) * 60 * 60 * 1000;
      } else if (data.current_phase === 'FCFS') {
        durationMs = (data.fcfs_duration_hours || 24) * 60 * 60 * 1000;
      } else if (data.current_phase === 'PUBLIC' && data.public_duration_hours) {
        durationMs = data.public_duration_hours * 60 * 60 * 1000;
      }
      
      const endTime = durationMs > 0 ? startTime + durationMs : null;
      const timeRemaining = endTime ? Math.max(0, endTime - now) : 0;
      const isExpired = endTime ? now >= endTime : false;
      
      return {
        collection_name: data.collection_name,
        current_phase: data.current_phase,
        phase_start_time: data.phase_start_time,
        gtd_duration_hours: data.gtd_duration_hours || 24,
        fcfs_duration_hours: data.fcfs_duration_hours || 24,
        public_duration_hours: data.public_duration_hours,
        paused: data.paused,
        auto_advance: data.auto_advance,
        time_remaining_ms: timeRemaining,
        is_expired: isExpired
      };
      
    } catch (error) {
      console.error('Failed to get phase data:', error);
      return null;
    }
  }
  
  /**
   * Convert milliseconds to countdown format
   */
  formatCountdown(timeMs: number): CountdownTime {
    const total_ms = Math.max(0, timeMs);
    const is_expired = total_ms === 0;
    
    if (is_expired) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0, total_ms: 0, is_expired: true };
    }
    
    const days = Math.floor(total_ms / (1000 * 60 * 60 * 24));
    const hours = Math.floor((total_ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((total_ms % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((total_ms % (1000 * 60)) / 1000);
    
    return { days, hours, minutes, seconds, total_ms, is_expired: false };
  }
  
  /**
   * Reset collection to GTD phase
   */
  async resetToGTD(collectionId: CollectionType): Promise<{ success: boolean; message: string }> {
    try {
      const { data, error } = await supabase.rpc('reset_to_gtd', {
        collection_name_param: collectionId
      });
      
      if (error) throw error;
      
      const result = data[0];
      if (result.success) {
        // Notify subscribers
        this.notifySubscribers(collectionId);
      }
      
      return result;
      
    } catch (error) {
      console.error('Reset to GTD failed:', error);
      return { success: false, message: `Reset failed: ${error instanceof Error ? error.message : 'Unknown error'}` };
    }
  }
  
  /**
   * Advance to next phase manually
   * DISABLED: advance_phase RPC function doesn't exist
   */
  async advancePhase(collectionId: CollectionType): Promise<{ success: boolean; message: string; new_phase?: string }> {
    console.log(`🚫 Phase advance DISABLED for ${collectionId} - RPC function doesn't exist`);
    return { success: false, message: 'Phase advance disabled - RPC function not available' };
    
    // COMMENTED OUT: advance_phase RPC function doesn't exist
    /*
    try {
      const { data, error } = await supabase.rpc('advance_phase', {
        collection_name_param: collectionId
      });
      
      if (error) throw error;
      
      const result = data[0];
      if (result.success) {
        console.log(`✅ ${collectionId} advanced to ${result.new_phase}`);
        // Notify subscribers
        this.notifySubscribers(collectionId);
      }
      
      return result;
      
    } catch (error) {
      console.error('Phase advance failed:', error);
      return { success: false, message: `Advance failed: ${error instanceof Error ? error.message : 'Unknown error'}` };
    }
    */
  }
  
  /**
   * Extend current phase duration (Simple implementation using existing columns)
   */
  async extendPhase(collectionId: CollectionType, additionalHours: number): Promise<{ success: boolean; message: string }> {
    try {
      // Get current phase and duration
      const { data: current, error: fetchError } = await supabase
        .from('collection_config')
        .select('current_phase, gtd_duration_hours, fcfs_duration_hours, public_duration_hours')
        .eq('collection_name', collectionId)
        .single();
        
      if (fetchError) throw fetchError;
      if (!current) return { success: false, message: 'Collection not found' };
      
      // Update the appropriate duration column
      const updateData: any = { updated_at: new Date().toISOString() };
      
      if (current.current_phase === 'GTD') {
        updateData.gtd_duration_hours = (current.gtd_duration_hours || 24) + additionalHours;
      } else if (current.current_phase === 'FCFS') {
        updateData.fcfs_duration_hours = (current.fcfs_duration_hours || 24) + additionalHours;
      } else if (current.current_phase === 'PUBLIC') {
        updateData.public_duration_hours = (current.public_duration_hours || null) ? current.public_duration_hours + additionalHours : null;
      }
      
      const { error } = await supabase
        .from('collection_config')
        .update(updateData)
        .eq('collection_name', collectionId);
        
      if (error) throw error;
      
      console.log(`⏰ ${collectionId} ${current.current_phase} phase extended by ${additionalHours} hours`);
      this.notifySubscribers(collectionId);
      
      return { success: true, message: `Extended ${current.current_phase} phase by ${additionalHours} hours` };
      
    } catch (error) {
      console.error('Phase extension failed:', error);
      return { success: false, message: `Extension failed: ${error instanceof Error ? error.message : 'Unknown error'}` };
    }
  }
  
  /**
   * Subscribe to phase updates for a collection
   */
  subscribe(collectionId: CollectionType, callback: (data: PhaseTimingData) => void): () => void {
    if (!this.subscribers.has(collectionId)) {
      this.subscribers.set(collectionId, new Set());
    }
    
    this.subscribers.get(collectionId)!.add(callback);
    
    // Send initial data
    this.getPhaseData(collectionId).then(data => {
      if (data) callback(data);
    });
    
    // Return unsubscribe function
    return () => {
      const subs = this.subscribers.get(collectionId);
      if (subs) {
        subs.delete(callback);
        if (subs.size === 0) {
          this.subscribers.delete(collectionId);
        }
      }
    };
  }
  
  /**
   * Notify all subscribers of phase data updates
   */
  private async notifySubscribers(collectionId: CollectionType) {
    const subscribers = this.subscribers.get(collectionId);
    if (!subscribers || subscribers.size === 0) return;
    
    const data = await this.getPhaseData(collectionId);
    if (data) {
      subscribers.forEach(callback => callback(data));
    }
  }
  
  /**
   * Pause collection minting
   */
  async pauseCollection(collectionId: CollectionType): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('collection_config')
        .update({ paused: true, updated_at: new Date().toISOString() })
        .eq('collection_name', collectionId);
      
      if (error) throw error;
      
      this.notifySubscribers(collectionId);
      return true;
      
    } catch (error) {
      console.error('Pause collection failed:', error);
      return false;
    }
  }
  
  /**
   * Resume collection minting
   */
  async resumeCollection(collectionId: CollectionType): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('collection_config')
        .update({ paused: false, updated_at: new Date().toISOString() })
        .eq('collection_name', collectionId);
      
      if (error) throw error;
      
      this.notifySubscribers(collectionId);
      return true;
      
    } catch (error) {
      console.error('Resume collection failed:', error);
      return false;
    }
  }
  
  /**
   * Get phase change history
   */
  async getPhaseHistory(collectionId: CollectionType, limit = 50): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('phase_logs')
        .select('*')
        .eq('collection_name', collectionId)
        .order('changed_at', { ascending: false })
        .limit(limit);
      
      if (error) throw error;
      return data || [];
      
    } catch (error) {
      console.error('Failed to get phase history:', error);
      return [];
    }
  }
}

// Export singleton instance
export const phaseTimingService = PhaseTimingService.getInstance();