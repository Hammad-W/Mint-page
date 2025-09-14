import { useEffect } from 'react';
import { COLLECTIONS } from '../data/collections';
import { realCandyMachineService } from '../services/realCandyMachineService';
import { supabase } from '../lib/supabase';

export const useSupplySyncService = () => {
  useEffect(() => {
    console.log('🚨 EMERGENCY: useSupplySyncService disabled to prevent collection_supply POST spam');
    // DISABLED: All supply sync operations temporarily disabled
    return;

    const syncAllCollections = async () => {
      for (const collection of COLLECTIONS) {
        if (collection.candyMachine) {
          try {
            const candyMachineState = await realCandyMachineService.getCandyMachineState(collection.candyMachine);

            if (candyMachineState) {
              // DISABLED: Supabase upsert temporarily disabled
              /*
              await supabase
                .from('collection_supply')
                .upsert({
                  collection_id: collection.id,
                  minted_count: candyMachineState.itemsRedeemed,
                  total_supply: candyMachineState.itemsAvailable,
                  updated_at: new Date().toISOString()
                }, {
                  onConflict: 'collection_id'
                });
              */

              console.log(`🔄 Synced ${collection.id}: ${candyMachineState.itemsRedeemed}/${candyMachineState.itemsAvailable}`);
            }
          } catch (error) {
            console.error(`Sync failed for ${collection.id}:`, error);
          }
        }
      }
    };

    // Initial sync
    // syncAllCollections(); // DISABLED

    // EMERGENCY FIX: Disabled 30-second polling to prevent database overload
    // const interval = setInterval(syncAllCollections, 30000);

    // return () => clearInterval(interval);
  }, []);
};