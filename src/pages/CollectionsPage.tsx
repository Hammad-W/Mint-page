// Enhanced Collections Page with proper contract synchronization
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import HeroBanner from '../components/HeroBanner';
import { COLLECTIONS, getCurrentTier } from '../data/collections';
import { CollectionPauseOverlay } from '../components/CollectionPauseOverlay';
import { PauseStateDemoPanel } from '../components/PauseStateDemoPanel';
import { useCollectionMintData, useTotalMintStats } from '../hooks/useCollectionMintData';

// Direct collection color mapping for production stability
const getCollectionGradient = (rarity: string) => {
  switch (rarity.toUpperCase()) {
    case 'COMMON':
      return 'from-emerald-600 to-emerald-700';
    case 'RARE':
      return 'from-purple-500 to-violet-600';
    case 'EPIC':
      return 'from-pink-500 to-rose-600';
    case 'LEGENDARY':
      return 'from-orange-500 to-amber-600';
    default:
      return 'from-emerald-600 to-emerald-700';
  }
};

const getCollectionBg = (rarity: string) => {
  switch (rarity.toUpperCase()) {
    case 'COMMON':
      return 'bg-cyan-400';
    case 'RARE':
      return 'bg-purple-500';
    case 'EPIC':
      return 'bg-pink-500';
    case 'LEGENDARY':
      return 'bg-orange-500';
    default:
      return 'bg-cyan-400';
  }
};

const getCollectionColors = (rarity: string) => {
  switch (rarity.toUpperCase()) {
    case 'COMMON':
      return { primary: '#059669', secondary: '#047857' };
    case 'RARE':
      return { primary: '#8b5cf6', secondary: '#7c3aed' };
    case 'EPIC':
      return { primary: '#ec4899', secondary: '#db2777' };
    case 'LEGENDARY':
      return { primary: '#f97316', secondary: '#ea580c' };
    default:
      return { primary: '#059669', secondary: '#047857' };
  }
};

// Updated Collection interface to include dynamic mintedSupply
interface DynamicCollection {
  id: string;
  name: string;
  rarity: string;
  image: string;
  description: string;
  totalSupply: number;
  mintedSupply: number; // This will be updated from localStorage
  basePrice: number;
  isActive: boolean;
  candyMachine?: string | undefined;
  collectionMint?: string | undefined;
}

// Use the new theme system - this function is now deprecated
// All gradient/color logic moved to theme system

export const CollectionsPage: React.FC = () => {
  const navigate = useNavigate();
  const mintData = useCollectionMintData();
  const { totalMinted } = useTotalMintStats();
  const [collections, setCollections] = useState<DynamicCollection[]>([]);

  // Load collection data with blockchain synchronization

  useEffect(() => {
    const updatedCollections: DynamicCollection[] = [];

    COLLECTIONS.forEach(collection => {
      // Get blockchain-synced mint count from hook
      const collectionType = collection.id.toLowerCase() as 'common' | 'rare' | 'epic' | 'legendary';
      const collectionMintData = mintData[collectionType];
      
      // Check if collection is paused or inactive
      const collectionKey = collection.id.toLowerCase();
      const isActive = localStorage.getItem(`vntg_active_${collectionKey}`) !== 'false';
      const isPaused = localStorage.getItem(`vntg_paused_${collectionKey}`) === 'true';

      updatedCollections.push({
        id: collection.id,
        name: collection.name,
        rarity: collection.rarity,
        image: collection.image,
        description: collection.description,
        totalSupply: collectionMintData.total,
        mintedSupply: collectionMintData.minted, // Real blockchain count
        basePrice: collection.basePrice,
        isActive: isActive && !isPaused, // Respect pause state
        candyMachine: collection.candyMachine,
        collectionMint: collection.collectionMint
      });
    });

    setCollections(updatedCollections);
  }, [mintData]); // Re-run when mint counts change

  return (
    <div className="min-h-screen" style={{ 
      background: 'radial-gradient(circle at center, #2a2a2a 0%, #1a1a1a 70%, #0f0f0f 100%)',
      minHeight: '100vh'
    }}>
      <div className="container mx-auto px-4 py-8">
        {/* Hero Banner with Integrated Supply Counter */}
        <HeroBanner />
        

        {/* Collections Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {collections.map((collection) => {
            const progressPercentage = collection.totalSupply > 0 
              ? (collection.mintedSupply / collection.totalSupply) * 100 
              : 0;
            
            // Get collection data for pause overlay
            const fullCollection = COLLECTIONS.find(c => c.id === collection.id);
            const currentTier = fullCollection ? getCurrentTier(fullCollection) : null;
            
            return (
              <div key={collection.id} className="group relative">
                {/* Price Badge */}
                <div className="absolute top-4 left-4 z-20">
                  <span 
                    className="px-3 py-1 rounded-full text-sm font-bold text-white"
                    style={{
                      background: `linear-gradient(135deg, ${getCollectionColors(collection.rarity).primary} 0%, ${getCollectionColors(collection.rarity).secondary} 100%)`,
                      boxShadow: `0 2px 8px ${getCollectionColors(collection.rarity).primary}40`
                    }}
                  >
                    ◎ {collection.basePrice}
                  </span>
                </div>

                {/* Collection Card with Pause Overlay */}
                <div 
                  className="backdrop-blur-lg rounded-xl overflow-hidden transition-all duration-300 group-hover:scale-105"
                  style={{ 
                    backgroundColor: '#000000',
                    border: '1px solid rgba(255, 255, 255, 0.1)'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#111111';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#000000';
                  }}
                >
                  {/* Image with Pause Overlay */}
                  <CollectionPauseOverlay
                    collection={fullCollection!}
                    currentTier={currentTier}
                    isActive={collection.isActive}
                    onNotifyRequest={() => {
                      // Handle notification request
                      console.log(`Notification requested for ${collection.id}`);
                    }}
                  >
                    <div className="aspect-square bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center">
                      <img 
                        src={collection.image} 
                        alt={collection.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.src = '/api/placeholder/400/400';
                        }}
                      />
                    </div>
                  </CollectionPauseOverlay>

                  {/* Content */}
                  <div className="p-6">
                    <h3 className="text-xl font-bold text-white mb-2">{collection.rarity}</h3>
                    <div className="bg-black rounded-lg p-3 mb-4">
                      <p className="text-gray-300 text-sm line-clamp-2">{collection.description}</p>
                    </div>
                    
                    {/* Progress */}
                    <div className="mb-4">
                      <div className="flex justify-between text-sm text-white mb-2">
                        <span>
                          {mintData[collection.id.toLowerCase() as 'common' | 'rare' | 'epic' | 'legendary']?.loading 
                            ? 'Loading...' 
                            : mintData[collection.id.toLowerCase() as 'common' | 'rare' | 'epic' | 'legendary']?.status === 'not_deployed'
                              ? 'Coming Soon'
                              : mintData[collection.id.toLowerCase() as 'common' | 'rare' | 'epic' | 'legendary']?.status === 'error'
                                ? 'Unable to Load'
                                : `${Math.round(progressPercentage)}% Sold`
                          }
                        </span>
                        <span>
                          {mintData[collection.id.toLowerCase() as 'common' | 'rare' | 'epic' | 'legendary']?.loading 
                            ? '.../..' 
                            : `${collection.mintedSupply}/${collection.totalSupply}`
                          }
                        </span>
                      </div>
                      <div className="w-full bg-gray-700/50 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full transition-all duration-500 ${
                            mintData[collection.id.toLowerCase() as 'common' | 'rare' | 'epic' | 'legendary']?.loading 
                              ? 'animate-pulse' 
                              : ''
                          }`}
                          style={{
                            background: `linear-gradient(135deg, ${getCollectionColors(collection.rarity).primary} 0%, ${getCollectionColors(collection.rarity).secondary} 100%)`,
                            width: `${progressPercentage}%`
                          }}
                        />
                      </div>
                      {mintData[collection.id.toLowerCase() as 'common' | 'rare' | 'epic' | 'legendary']?.error && (
                        <div className="text-xs text-red-400 mt-1">
                          ⚠️ {mintData[collection.id.toLowerCase() as 'common' | 'rare' | 'epic' | 'legendary']?.error}
                        </div>
                      )}
                    </div>

                    {/* View Collection Button */}
                    <button
                      onClick={() => navigate(`/mint/${collection.id}`)}
                      className="w-full py-3 px-4 rounded-lg font-bold text-white transition-all duration-200 transform hover:scale-105"
                      style={{
                        background: `linear-gradient(135deg, ${getCollectionColors(collection.rarity).primary} 0%, ${getCollectionColors(collection.rarity).secondary} 100%)`,
                        boxShadow: `0 4px 15px ${getCollectionColors(collection.rarity).primary}40`
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.boxShadow = `0 6px 20px ${getCollectionColors(collection.rarity).primary}60`;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.boxShadow = `0 4px 15px ${getCollectionColors(collection.rarity).primary}40`;
                      }}
                    >
                      View Collection
                    </button>
                    
                    {/* Simple Phase Status */}
                    {currentTier && (
                      <div className="mt-2 text-center">
                        <span 
                          className="px-2 py-1 rounded-full text-xs font-bold text-white"
                          style={{
                            backgroundColor: getCollectionColors(collection.rarity).primary,
                            boxShadow: `0 2px 6px ${getCollectionColors(collection.rarity).primary}40`
                          }}
                        >
                          {currentTier.toUpperCase()} Phase Active
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Stats Section */}
        <div className="mt-16 bg-black/10 backdrop-blur-lg rounded-2xl p-8">
          <div className="grid md:grid-cols-3 gap-8 text-center">
            <div>
              <div className="text-4xl font-bold text-white mb-2">
                {collections.reduce((acc, col) => acc + col.totalSupply, 0)}
              </div>
              <div className="text-white">Total Supply</div>
            </div>
            <div>
              <div className="text-4xl font-bold text-white mb-2">
                {totalMinted}
              </div>
              <div className="text-white">Total Minted</div>
            </div>
            <div>
              <div className="text-4xl font-bold text-white mb-2">4</div>
              <div className="text-white">Rarity Tiers</div>
            </div>
          </div>
        </div>
        
        {/* Demo Panel for Testing Pause States */}
        <PauseStateDemoPanel />
      </div>
    </div>
  );
};