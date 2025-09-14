import React from 'react';
import { useCollectionMintData, useCollectionMintCount, useTotalMintStats } from '../hooks/useCollectionMintData';

/**
 * Test component to verify the new mint data hook works correctly
 * This component will show whether the data is loading correctly or if there are issues
 */
export const CollectionDataTest: React.FC = () => {
  const mintData = useCollectionMintData();
  const commonData = useCollectionMintCount('common');
  const totalStats = useTotalMintStats();

  return (
    <div className="bg-gray-800 p-6 rounded-lg space-y-4">
      <h2 className="text-xl font-bold text-white mb-4">🧪 Collection Data Test</h2>
      
      {/* Overall Stats */}
      <div className="bg-gray-700 p-4 rounded">
        <h3 className="text-lg font-semibold text-white mb-2">Total Stats</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-400">Total Minted:</span>
            <span className="text-white ml-2">{totalStats.totalMinted}</span>
          </div>
          <div>
            <span className="text-gray-400">Total Supply:</span>
            <span className="text-white ml-2">{totalStats.totalSupply}</span>
          </div>
          <div>
            <span className="text-gray-400">Progress:</span>
            <span className="text-white ml-2">{totalStats.totalProgress.toFixed(1)}%</span>
          </div>
          <div>
            <span className="text-gray-400">Collections:</span>
            <span className="text-white ml-2">{totalStats.collections}</span>
          </div>
        </div>
      </div>

      {/* Individual Collection Data */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Object.entries(mintData).map(([collectionId, data]) => (
          <div key={collectionId} className="bg-gray-700 p-4 rounded">
            <h3 className="text-lg font-semibold text-white mb-2 capitalize">
              {collectionId}
            </h3>
            
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Status:</span>
                <span className={`text-white ${
                  data.loading ? 'text-yellow-400' :
                  data.status === 'error' ? 'text-red-400' :
                  data.status === 'not_deployed' ? 'text-orange-400' :
                  'text-green-400'
                }`}>
                  {data.loading ? 'Loading...' :
                   data.status === 'error' ? 'Error' :
                   data.status === 'not_deployed' ? 'Not Deployed' :
                   'Deployed'}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-400">Minted:</span>
                <span className="text-white">{data.minted}/{data.total}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-400">Progress:</span>
                <span className="text-white">
                  {((data.minted / data.total) * 100).toFixed(1)}%
                </span>
              </div>
              
              {data.error && (
                <div className="text-xs text-red-400 mt-2">
                  Error: {data.error}
                </div>
              )}
              
              <div className="w-full bg-gray-600 rounded-full h-2 mt-2">
                <div 
                  className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(data.minted / data.total) * 100}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Common Collection Specific Test */}
      <div className="bg-gray-700 p-4 rounded">
        <h3 className="text-lg font-semibold text-white mb-2">Common Collection (useCollectionMintCount test)</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-400">Minted:</span>
            <span className="text-white ml-2">{commonData.minted}</span>
          </div>
          <div>
            <span className="text-gray-400">Total:</span>
            <span className="text-white ml-2">{commonData.total}</span>
          </div>
          <div>
            <span className="text-gray-400">Progress:</span>
            <span className="text-white ml-2">{commonData.progress.toFixed(1)}%</span>
          </div>
          <div>
            <span className="text-gray-400">Loading:</span>
            <span className="text-white ml-2">{commonData.loading ? 'Yes' : 'No'}</span>
          </div>
        </div>
        {commonData.error && (
          <div className="text-xs text-red-400 mt-2">
            Error: {commonData.error}
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="bg-blue-900/30 border border-blue-500/50 p-4 rounded">
        <h3 className="text-blue-200 font-semibold mb-2">✅ Expected Results</h3>
        <div className="text-blue-100 text-sm space-y-1">
          <p>• <strong>Common:</strong> Should show real blockchain data (not 100/100)</p>
          <p>• <strong>Rare/Epic/Legendary:</strong> Should show real data if deployed, 0/100 if not</p>
          <p>• <strong>No false "100% Sold":</strong> Collections should never show 100% when they're not</p>
          <p>• <strong>Proper Error Handling:</strong> Errors should show helpful messages, not fake data</p>
          <p>• <strong>Loading States:</strong> Should show loading initially, then real data</p>
        </div>
      </div>
    </div>
  );
};