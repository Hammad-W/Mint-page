// Test component to validate countdown functionality
import React, { useState } from 'react';
import { apiClient } from '../services/apiClient';

export const CountdownTester: React.FC = () => {
  const [testEndTime, setTestEndTime] = useState('');
  
  const createTestPhase = async () => {
    if (!testEndTime) {
      alert('Please set an end time');
      return;
    }
    
    try {
      // Create a test phase that ends at the specified time
      const endTime = new Date(testEndTime);
      const startTime = new Date(Date.now() - 60000); // Started 1 minute ago
      
      console.log('Creating test phase:', {
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString()
      });
      
      // This would typically call the API to create/update a phase
      // For testing, we'll trigger a custom event
      window.dispatchEvent(new CustomEvent('admin-phase-update', { 
        detail: {
          testPhase: {
            id: 'test-phase',
            start_time: startTime.toISOString(),
            end_time: endTime.toISOString(),
            is_active: true,
            type: 'GTD',
            collection_tier: 'common'
          }
        }
      }));
      
      alert(`Test phase created! Ends at: ${endTime.toLocaleString()}`);
    } catch (error) {
      console.error('Error creating test phase:', error);
    }
  };
  
  const extendPhaseBy = async (minutes: number) => {
    try {
      // Simulate extending the current phase
      const newEndTime = new Date(Date.now() + (minutes * 60 * 1000));
      
      console.log('Extending phase to:', newEndTime.toISOString());
      
      window.dispatchEvent(new CustomEvent('admin-phase-update', { 
        detail: {
          testPhase: {
            id: 'test-phase',
            start_time: new Date(Date.now() - 60000).toISOString(),
            end_time: newEndTime.toISOString(),
            is_active: true,
            type: 'GTD',
            collection_tier: 'common'
          }
        }
      }));
      
      alert(`Phase extended by ${minutes} minutes! New end time: ${newEndTime.toLocaleString()}`);
    } catch (error) {
      console.error('Error extending phase:', error);
    }
  };
  
  if (process.env.NODE_ENV !== 'development') {
    return null; // Only show in development
  }
  
  return (
    <div className="fixed bottom-4 right-4 p-4 bg-yellow-100 border border-yellow-300 rounded-lg shadow-lg">
      <h3 className="font-bold text-sm mb-2">Countdown Tester</h3>
      
      <div className="space-y-2">
        <div>
          <label className="text-xs">End Time:</label>
          <input
            type="datetime-local"
            value={testEndTime}
            onChange={(e) => setTestEndTime(e.target.value)}
            className="w-full text-xs p-1 border rounded"
          />
        </div>
        
        <button
          onClick={createTestPhase}
          className="w-full bg-blue-500 text-white text-xs p-1 rounded hover:bg-blue-600"
        >
          Create Test Phase
        </button>
        
        <div className="flex space-x-1">
          <button
            onClick={() => extendPhaseBy(5)}
            className="flex-1 bg-green-500 text-white text-xs p-1 rounded hover:bg-green-600"
          >
            +5 min
          </button>
          <button
            onClick={() => extendPhaseBy(15)}
            className="flex-1 bg-green-500 text-white text-xs p-1 rounded hover:bg-green-600"
          >
            +15 min
          </button>
          <button
            onClick={() => extendPhaseBy(60)}
            className="flex-1 bg-green-500 text-white text-xs p-1 rounded hover:bg-green-600"
          >
            +1 hour
          </button>
        </div>
      </div>
    </div>
  );
};