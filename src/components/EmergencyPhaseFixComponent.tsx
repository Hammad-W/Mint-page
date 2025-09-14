
import React, { useState } from 'react';
import { supabase } from '../lib/supabase';

export const EmergencyPhaseFixComponent: React.FC = () => {
  const [isFixing, setIsFixing] = useState(false);
  const [results, setResults] = useState<string[]>([]);

  const addResult = (message: string) => {
    setResults(prev => [...prev, message]);
    console.log(message);
  };

  const applyEmergencyFix = async () => {
    setIsFixing(true);
    setResults([]);

    addResult('🚨 APPLYING EMERGENCY PHASE TIMING FIX...');

    try {
      // Step 1: Reset all collections to GTD with proper timing
      addResult('Resetting all collections to GTD phase...');
      
      const now = new Date().toISOString();
      const gtdEndTime = new Date(Date.now() + (48 * 60 * 60 * 1000)).toISOString(); // 48 hours from now

      const { error: updateError } = await supabase
        .from('collection_config')
        .update({
          current_phase: 'GTD',
          phase_start_time: now,
          phase_end_time: gtdEndTime,
          next_phase: 'FCFS',
          gtd_duration_hours: 48,
          fcfs_duration_hours: 48,
          public_duration_hours: null,
          paused: false,
          auto_advance: true,
          cycle_start_time: now,
          updated_at: now
        })
        .in('collection_name', ['common', 'rare', 'epic', 'legendary']);

      if (updateError) {
        throw updateError;
      }

      addResult('✅ Successfully reset all collections to GTD phase');
      addResult('✅ Set phase_end_time to 48 hours from now');
      addResult('✅ Enabled auto_advance');
      addResult('✅ Unpaused all collections');

      // Step 2: Verify the fix
      addResult('Verifying the fix...');
      
      console.log('🔍 [EmergencyPhaseFixComponent] Making collection_config request:', {
        timestamp: new Date().toISOString(),
        pattern: 'collection_name,current_phase,phase_start_time,phase_end_time,paused,auto_advance',
        stackTrace: new Error().stack?.split('\n')[1] || 'unknown'
      });

      const { data: collections, error: verifyError } = await supabase
        .from('collection_config')
        .select('collection_name, current_phase, phase_start_time, phase_end_time, paused, auto_advance')
        .order('collection_name');

      if (verifyError) {
        throw verifyError;
      }

      addResult('=== VERIFICATION RESULTS ===');
      collections?.forEach(col => {
        const endTime = new Date(col.phase_end_time);
        const timeLeft = Math.ceil((endTime.getTime() - Date.now()) / (1000 * 60 * 60)); // hours
        
        addResult(`${col.collection_name.toUpperCase()}: ${col.current_phase} phase`);
        addResult(`  ⏱️  Time remaining: ${timeLeft} hours`);
        addResult(`  🎯 Status: ${col.paused ? '🔴 PAUSED' : '🟢 LIVE FOR MINTING'}`);
        addResult(`  🔄 Auto-advance: ${col.auto_advance ? 'ON' : 'OFF'}`);
      });

      addResult('');
      addResult('🎉 EMERGENCY FIX COMPLETE!');
      addResult('🚀 All collections are now LIVE for minting in GTD phase!');
      addResult('⏰ Each collection will auto-advance to FCFS after 48 hours');

    } catch (error) {
      addResult(`❌ Emergency fix failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsFixing(false);
    }
  };

  return (
    <div className="p-6 bg-red-900 border-2 border-red-500 rounded-lg">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-red-300 mb-4">
          🚨 EMERGENCY PHASE TIMING FIX
        </h2>
        <p className="text-red-200 mb-4">
          This will immediately fix the "not live" and "no time available" issues by:
        </p>
        <ul className="text-red-200 text-sm space-y-1 mb-4">
          <li>• Reset all collections to GTD phase</li>
          <li>• Set proper phase_end_time (48 hours from now)</li>
          <li>• Unpause all collections</li>
          <li>• Enable auto-advance</li>
        </ul>
        
        <button
          onClick={applyEmergencyFix}
          disabled={isFixing}
          className="bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white px-6 py-3 rounded-lg font-bold text-lg"
        >
          {isFixing ? 'APPLYING FIX...' : '🚨 APPLY EMERGENCY FIX NOW'}
        </button>
      </div>

      {/* Results */}
      <div className="bg-black rounded-lg p-4 max-h-96 overflow-y-auto">
        {results.length === 0 ? (
          <p className="text-gray-400 text-sm">Click the button above to apply the emergency fix...</p>
        ) : (
          <div className="space-y-1">
            {results.map((result, index) => (
              <div key={index} className="text-sm font-mono">
                <span className={
                  result.includes('✅') ? 'text-green-400' :
                  result.includes('❌') ? 'text-red-400' :
                  result.includes('🚨') || result.includes('===') ? 'text-yellow-400 font-bold' :
                  result.includes('🎉') || result.includes('🚀') ? 'text-green-300 font-bold' :
                  'text-gray-300'
                }>
                  {result}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default EmergencyPhaseFixComponent;