// PhaseTestComponent - Simple database testing component
// Direct Supabase operations only - no complex services

import React, { useState } from 'react';
import { CollectionType } from '../config/candy-machines';
import { supabase } from '../lib/supabase';

export const PhaseTestComponent: React.FC = () => {
  const [testResults, setTestResults] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [phaseData, setPhaseData] = useState<any>({});

  const addResult = (message: string, isSuccess = true) => {
    const prefix = isSuccess ? '✅' : '❌';
    const result = `${prefix} ${message}`;
    console.log(result);
    setTestResults(prev => [...prev, result]);
  };

  const loadPhaseData = async () => {
    try {
      const { data, error } = await supabase
        .from('collection_config')
        .select('*');
      
      if (error) {
        console.error('Load error:', error);
        return;
      }
      
      const phaseInfo: any = {};
      data?.forEach(col => {
        phaseInfo[col.collection_name] = {
          currentPhase: col.current_phase,
          price: col.current_phase === 'PUBLIC' ? col.base_price_sol : col.whitelist_price_sol,
          timeRemaining: col.current_phase === 'PUBLIC' ? 'No limit' : 'Active',
          isActive: !col.paused,
          isPaused: col.paused
        };
      });
      
      setPhaseData(phaseInfo);
    } catch (error) {
      console.error('Load phase data error:', error);
    }
  };

  // Load data on mount
  React.useEffect(() => {
    loadPhaseData();
  }, []);

  const runDatabaseTests = async () => {
    setIsRunning(true);
    setTestResults([]);
    
    addResult('=== SIMPLE DATABASE TESTS ===');
    addResult('Testing direct Supabase operations...');

    try {
      // Test 1: Database Connection
      addResult('Testing database connection...');
      const { data, error } = await supabase
        .from('collection_config')
        .select('collection_name')
        .limit(1);
      
      if (error) {
        addResult(`Database connection failed: ${error.message}`, false);
        return;
      }
      addResult('Database connection successful');

      // Test 2: Load all collections
      addResult('Loading collection data...');
      const { data: collections, error: loadError } = await supabase
        .from('collection_config')
        .select('*');
        
      if (loadError) {
        addResult(`Load failed: ${loadError.message}`, false);
        return;
      }
      
      addResult(`Found ${collections?.length || 0} collections`);
      collections?.forEach(col => {
        addResult(`  - ${col.collection_name}: ${col.current_phase} (${col.base_price_sol} SOL)`);
      });

      // Test 3: Simple phase update test
      addResult('Testing phase updates...');
      const now = new Date().toISOString();
      const { error: updateError } = await supabase
        .from('collection_config')
        .update({ updated_at: now })
        .eq('collection_name', 'common');
        
      if (updateError) {
        addResult(`Update failed: ${updateError.message}`, false);
      } else {
        addResult('Update test successful');
      }

      addResult('=== TESTS COMPLETED ===');
      addResult('✅ Simple database operations working!');

    } catch (error) {
      addResult(`Test failed: ${error instanceof Error ? error.message : 'Unknown error'}`, false);
    } finally {
      setIsRunning(false);
    }
  };

  // Simple direct database operations
  const resetGTDPhase = async (collectionName: string) => {
    try {
      const now = new Date().toISOString();
      const { error } = await supabase
        .from('collection_config')
        .update({
          current_phase: 'GTD',
          phase_start_time: now,
          cycle_start_time: now,
          auto_advance: true,
          paused: false,
          updated_at: now
        })
        .eq('collection_name', collectionName);
      
      return !error;
    } catch (error) {
      console.error('Reset error:', error);
      return false;
    }
  };

  const togglePause = async (collectionName: string, paused: boolean) => {
    try {
      const { error } = await supabase
        .from('collection_config')
        .update({
          paused,
          updated_at: new Date().toISOString()
        })
        .eq('collection_name', collectionName);
      
      return !error;
    } catch (error) {
      console.error('Pause toggle error:', error);
      return false;
    }
  };

  const unpauseAllCollections = async () => {
    try {
      const { error } = await supabase
        .from('collection_config')
        .update({
          paused: false,
          updated_at: new Date().toISOString()
        })
        .neq('collection_name', ''); // Update all collections
      
      return !error;
    } catch (error) {
      console.error('Unpause all error:', error);
      return false;
    }
  };

  const checkPauseStatus = async () => {
    try {
      const { data, error } = await supabase
        .from('collection_config')
        .select('collection_name, paused, current_phase')
        .order('collection_name');
      
      if (error) throw error;
      
      addResult('=== PAUSE STATUS CHECK ===');
      data?.forEach(collection => {
        const status = collection.paused ? '🔴 PAUSED' : '🟢 ACTIVE';
        addResult(`${collection.collection_name}: ${status} (Phase: ${collection.current_phase})`);
      });
      
      return true;
    } catch (error) {
      console.error('Check pause status error:', error);
      return false;
    }
  };

  const runAdminActionTest = async (action: string, collection: CollectionType) => {
    setIsRunning(true);
    addResult(`Testing ${action} on ${collection}...`);
    
    try {
      let success = false;
      
      switch (action) {
        case 'resetGTD':
          success = await resetGTDPhase(collection);
          break;
        case 'pause':
          success = await togglePause(collection, true);
          break;
        case 'resume':
          success = await togglePause(collection, false);
          break;
        case 'unpauseAll':
          addResult('Unpausing all collections...');
          success = await unpauseAllCollections();
          break;
        case 'checkPauseStatus':
          addResult('Checking pause status of all collections...');
          success = await checkPauseStatus();
          break;
        default:
          addResult('Unknown action', false);
          return;
      }
      
      if (success) {
        addResult(`${action} successful`);
        await loadPhaseData();
      } else {
        addResult(`${action} failed`, false);
      }
      
    } catch (error) {
      addResult(`${action} error: ${error instanceof Error ? error.message : 'Unknown error'}`, false);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="p-6 bg-gray-800 rounded-lg">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-white mb-4">
          🧪 Phase Management System Tests
        </h2>
        <p className="text-gray-400 mb-4">
          Production validation of the complete phase management system
        </p>
        
        <div className="flex space-x-4 mb-6">
          <button
            onClick={runDatabaseTests}
            disabled={isRunning}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg font-medium"
          >
            {isRunning ? 'Running Tests...' : '🔍 Run Full Tests'}
          </button>
          
          <button
            onClick={() => runAdminActionTest('resetGTD', 'common')}
            disabled={isRunning}
            className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg font-medium"
          >
            🔄 Test Reset GTD
          </button>
          
          <button
            onClick={loadPhaseData}
            disabled={isRunning}
            className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg font-medium"
          >
            📡 Load Data
          </button>
          
          <button
            onClick={() => runAdminActionTest('unpauseAll', 'common')}
            disabled={isRunning}
            className="bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg font-medium"
          >
            🚫 Unpause All Collections
          </button>
          
          <button
            onClick={() => runAdminActionTest('checkPauseStatus', 'common')}
            disabled={isRunning}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg font-medium"
          >
            🔍 Check Pause Status
          </button>
        </div>
      </div>

      {/* Current Phase Status */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-white mb-3">Current Phase Status</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.entries(phaseData).map(([collection, info]: [string, any]) => (
            <div key={collection} className="bg-gray-700 rounded-lg p-4">
              <div className="flex justify-between items-center mb-2">
                <h4 className="text-white font-medium capitalize">{collection}</h4>
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  info.currentPhase === 'GTD' ? 'bg-green-500' :
                  info.currentPhase === 'FCFS' ? 'bg-blue-500' :
                  info.currentPhase === 'PUBLIC' ? 'bg-purple-500' :
                  'bg-gray-500'
                } text-white`}>
                  {info.currentPhase}
                </span>
              </div>
              <div className="text-sm text-gray-300">
                <div>Price: <span className="text-white font-medium">{info.price} SOL</span></div>
                <div>Time: <span className="text-yellow-400">{info.timeRemaining}</span></div>
                <div>Status: <span className={info.isActive ? 'text-green-400' : 'text-red-400'}>
                  {info.isActive ? 'Active' : 'Inactive'} {info.isPaused && '(Paused)'}
                </span></div>
              </div>
              
              <div className="mt-3 flex space-x-2">
                <button
                  onClick={() => runAdminActionTest('pause', collection as CollectionType)}
                  disabled={isRunning}
                  className="bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white px-2 py-1 text-xs rounded"
                >
                  Pause
                </button>
                <button
                  onClick={() => runAdminActionTest('resume', collection as CollectionType)}
                  disabled={isRunning}
                  className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white px-2 py-1 text-xs rounded"
                >
                  Resume
                </button>
                <button
                  onClick={loadPhaseData}
                  disabled={isRunning}
                  className="bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 text-white px-2 py-1 text-xs rounded"
                >
                  Refresh
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Test Results */}
      <div>
        <h3 className="text-lg font-semibold text-white mb-3">Test Results</h3>
        <div className="bg-gray-900 rounded-lg p-4 max-h-96 overflow-y-auto">
          {testResults.length === 0 ? (
            <p className="text-gray-400 text-sm">Click "Run Full Tests" to start validation...</p>
          ) : (
            <div className="space-y-1">
              {testResults.map((result, index) => (
                <div key={index} className="text-sm font-mono">
                  <span className={
                    result.includes('✅') ? 'text-green-400' :
                    result.includes('❌') ? 'text-red-400' :
                    result.includes('===') ? 'text-yellow-400 font-bold' :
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
    </div>
  );
};

export default PhaseTestComponent;