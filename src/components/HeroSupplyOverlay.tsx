import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { COLLECTIONS } from '../data/collections';
import { realCandyMachineService } from '../services/realCandyMachineService';

interface HeroSupplyOverlayProps {
  className?: string;
}

export const HeroSupplyOverlay: React.FC<HeroSupplyOverlayProps> = ({ className = "" }) => {
  const [totalMinted, setTotalMinted] = useState(0);
  const [totalSupply, setTotalSupply] = useState(400);
  const [rarityCount] = useState(4); // Static - we have 4 rarities
  const [isLoading, setIsLoading] = useState(true);

  // Fetch supply data
  const fetchSupplyData = async () => {
    console.log('🚨 EMERGENCY: HeroSupplyOverlay fetchSupplyData disabled to prevent collection_supply POST spam');
    // DISABLED: Use static fallback data to prevent API spam
    setTotalMinted(0); // Static fallback
    setTotalSupply(400); // Static fallback
    setIsLoading(false);
    return;

    try {
      let totalMintedCount = 0;
      let totalSupplyCount = 0;

      for (const collection of COLLECTIONS) {
        if (collection.candyMachine) {
          try {
            // DISABLED: TypeScript fix - collection.candyMachine could be undefined
            // const candyMachineState = await realCandyMachineService.getCandyMachineState(collection.candyMachine);
            // const minted = candyMachineState?.itemsRedeemed || 0;
            // const total = candyMachineState?.itemsAvailable || collection.totalSupply;

            // totalMintedCount += minted;
            // totalSupplyCount += total;

            // DISABLED: Supabase upsert temporarily disabled
            /*
            await supabase
              .from('collection_supply')
              .upsert({
                collection_id: collection.id,
                minted_count: minted,
                total_supply: total,
                updated_at: new Date().toISOString()
              }, {
                onConflict: 'collection_id'
              });
            */

          } catch (error) {
            console.error(`Error fetching ${collection.id} supply:`, error);
            // Fallback to static data
            totalMintedCount += collection.mintedSupply || 0;
            totalSupplyCount += collection.totalSupply;
          }
        } else {
          // No candy machine, use static data
          totalMintedCount += collection.mintedSupply || 0;
          totalSupplyCount += collection.totalSupply;
        }
      }

      setTotalMinted(totalMintedCount);
      setTotalSupply(totalSupplyCount);
      setIsLoading(false);

    } catch (error) {
      console.error('Error fetching supply data:', error);
      setIsLoading(false);
    }
  };

  // EMERGENCY DISABLE: useEffect disabled to prevent collection_supply POST spam
  useEffect(() => {
    console.log('🚨 EMERGENCY: HeroSupplyOverlay useEffect disabled to prevent POST spam');
    // DISABLED: Use static fallback data immediately
    fetchSupplyData(); // This now just sets static data
    return;

    // Handle async fetch
    // fetchSupplyData().catch(console.error); // DISABLED

    const subscription = supabase
      .channel('hero-supply-updates')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'mint_transactions'
      }, (payload) => {
        console.log('🔄 Hero: New mint detected, updating supply:', payload);
        // fetchSupplyData().catch(console.error); // DISABLED
      });

    // Subscribe without returning the promise
    // subscription.subscribe(); // DISABLED

    return () => {
      // subscription.unsubscribe(); // DISABLED
    };
  }, []);

  if (isLoading) {
    return (
      <div className={`absolute bottom-0 right-0 ${className}`}>
        <div 
          className="px-6 rounded-tl-lg backdrop-blur-sm flex items-center justify-center"
          style={{
            background: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.7) 50%, rgba(0,0,0,0.4) 100%)',
            height: '50px',
            minWidth: '200px'
          }}
        >
          <div className="flex space-x-4 text-white items-center h-full">
            <div className="text-center">
              <div className="w-6 h-4 bg-gray-600 rounded animate-pulse mb-0.5"></div>
              <div className="w-8 h-2 bg-gray-600 rounded animate-pulse"></div>
            </div>
            <div className="text-center">
              <div className="w-6 h-4 bg-gray-600 rounded animate-pulse mb-0.5"></div>
              <div className="w-8 h-2 bg-gray-600 rounded animate-pulse"></div>
            </div>
            <div className="text-center">
              <div className="w-3 h-4 bg-gray-600 rounded animate-pulse mb-0.5"></div>
              <div className="w-6 h-2 bg-gray-600 rounded animate-pulse"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`absolute bottom-0 right-0 ${className}`}>
      {/* Gradient black strip background - matches left strip height */}
      <div 
        className="px-6 rounded-tl-lg backdrop-blur-sm flex items-center justify-center"
        style={{
          background: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.7) 50%, rgba(0,0,0,0.4) 100%)',
          height: '50px',
          minWidth: '200px'
        }}
      >
        <div className="flex space-x-4 text-white items-center h-full">
          {/* Total Supply */}
          <div className="text-center">
            <div className="text-lg font-bold leading-tight text-white hero-text" style={{ fontWeight: '700' }}>
              {totalSupply.toLocaleString()}
            </div>
            <div className="text-sm text-white font-bold hero-text" style={{ fontWeight: '600' }}>
              Total Supply
            </div>
          </div>

          {/* Total Minted */}
          <div className="text-center">
            <div className="text-lg font-bold leading-tight text-white hero-text" style={{ fontWeight: '700' }}>
              {totalMinted.toLocaleString()}
            </div>
            <div className="text-sm text-white font-bold hero-text" style={{ fontWeight: '600' }}>
              Total Minted
            </div>
          </div>

          {/* Rarity Count */}
          <div className="text-center">
            <div className="text-lg font-bold leading-tight text-white hero-text" style={{ fontWeight: '700' }}>
              {rarityCount}
            </div>
            <div className="text-sm text-white font-bold hero-text" style={{ fontWeight: '600' }}>
              Rarity
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};