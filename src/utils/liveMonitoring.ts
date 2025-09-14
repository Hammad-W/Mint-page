// Live Monitoring System with WebSocket/Polling for Real-time Updates
import { CollectionType, CANDY_MACHINE_CONFIGS } from '../config/candy-machines';

export interface MintEvent {
  collection: CollectionType;
  timestamp: number;
  walletAddress: string;
  phase: 'gtd' | 'fcfs' | 'public';
  price: number;
  txSignature?: string;
  mintNumber: number;
}

export interface LiveMetrics {
  totalMinted: number;
  totalRevenue: number;
  activeCollections: number;
  currentMintRate: number; // mints per minute
  peakMintRate: number;
  avgTransactionTime: number;
  errorRate: number;
}

export interface CollectionMetrics {
  collection: CollectionType;
  minted: number;
  supply: number;
  revenue: number;
  currentPhase: string;
  mintRate: number;
  lastMintTime: number;
  phaseProgress: number;
}

export type MonitoringEventHandler = (data: {
  type: 'mint' | 'metrics' | 'error' | 'phase_change' | 'price_update';
  payload: any;
}) => void;

export class LiveMonitoringSystem {
  private isMonitoring = false;
  private pollingInterval: NodeJS.Timeout | null = null;
  private websocket: WebSocket | null = null;
  private eventHandlers: MonitoringEventHandler[] = [];
  private lastMetrics: LiveMetrics | null = null;
  private mintHistory: MintEvent[] = [];
  
  constructor(
    private useWebSocket = false,
    private pollingIntervalMs = 5000
  ) {}

  /**
   * Start live monitoring
   */
  startMonitoring(): void {
    if (this.isMonitoring) {
      console.warn('⚠️ Monitoring already active');
      return;
    }

    this.isMonitoring = true;
    console.log('🚀 Starting live monitoring system...');

    if (this.useWebSocket) {
      this.initializeWebSocket();
    } else {
      this.initializePolling();
    }

    this.loadHistoricalData();
  }

  /**
   * Stop live monitoring
   */
  stopMonitoring(): void {
    if (!this.isMonitoring) return;

    this.isMonitoring = false;
    console.log('⏹ Stopping live monitoring system...');

    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }

    if (this.websocket) {
      this.websocket.close();
      this.websocket = null;
    }
  }

  /**
   * Add event handler
   */
  addEventListener(handler: MonitoringEventHandler): void {
    this.eventHandlers.push(handler);
  }

  /**
   * Remove event handler
   */
  removeEventListener(handler: MonitoringEventHandler): void {
    this.eventHandlers = this.eventHandlers.filter(h => h !== handler);
  }

  /**
   * Initialize WebSocket connection (for production)
   */
  private initializeWebSocket(): void {
    try {
      // In production, this would connect to your WebSocket server
      // const wsUrl = process.env.NODE_ENV === 'production' 
      //   ? 'wss://api.vntg.com/ws' 
      //   : 'ws://localhost:8080/ws';
      
      // For demo purposes, simulate WebSocket events
      console.log('🔌 WebSocket monitoring not available in demo mode, falling back to polling');
      this.initializePolling();
      
    } catch (error) {
      console.error('❌ WebSocket connection failed:', error);
      this.initializePolling();
    }
  }

  /**
   * Initialize polling-based monitoring
   */
  private initializePolling(): void {
    console.log(`🔄 Starting polling every ${this.pollingIntervalMs}ms`);
    
    this.pollingInterval = setInterval(() => {
      this.pollForUpdates();
    }, this.pollingIntervalMs);

    // Initial poll
    this.pollForUpdates();
  }

  /**
   * Poll for updates
   */
  private async pollForUpdates(): Promise<void> {
    try {
      // Get current metrics
      const currentMetrics = this.calculateLiveMetrics();
      
      // Check for changes
      if (this.hasMetricsChanged(currentMetrics)) {
        this.broadcastEvent('metrics', currentMetrics);
        this.lastMetrics = currentMetrics;
      }

      // Check for new mints
      await this.checkForNewMints();

      // Check for phase changes
      this.checkForPhaseChanges();

      // Check for price updates
      this.checkForPriceUpdates();

    } catch (error) {
      console.error('❌ Polling error:', error);
      this.broadcastEvent('error', { error: error });
    }
  }

  /**
   * Calculate live metrics
   */
  private calculateLiveMetrics(): LiveMetrics {
    let totalMinted = 0;
    let totalRevenue = 0;
    let activeCollections = 0;

    Object.entries(CANDY_MACHINE_CONFIGS).forEach(([id, config]) => {
      const minted = parseInt(localStorage.getItem(`${id}_minted`) || '0');
      const price = parseFloat(localStorage.getItem(`vntg_price_${id}`) || config.price.toString());
      const isActive = localStorage.getItem(`vntg_active_${id}`) !== 'false';
      const currentPhase = localStorage.getItem(`vntg_current_phase_${id}`);

      totalMinted += minted;
      totalRevenue += minted * price;
      
      if (isActive && currentPhase && currentPhase !== 'ended') {
        activeCollections++;
      }
    });

    // Calculate mint rate from recent history
    const now = Date.now();
    const recentMints = this.mintHistory.filter(mint => 
      now - mint.timestamp < 10 * 60 * 1000 // Last 10 minutes
    );
    const currentMintRate = recentMints.length / 10; // mints per minute

    // Calculate peak mint rate
    const peakMintRate = this.calculatePeakMintRate();

    // Calculate average transaction time (simulated)
    const avgTransactionTime = this.calculateAvgTransactionTime();

    // Calculate error rate (simulated)
    const errorRate = this.calculateErrorRate();

    return {
      totalMinted,
      totalRevenue,
      activeCollections,
      currentMintRate,
      peakMintRate,
      avgTransactionTime,
      errorRate
    };
  }

  /**
   * Check if metrics have changed significantly
   */
  private hasMetricsChanged(newMetrics: LiveMetrics): boolean {
    if (!this.lastMetrics) return true;

    const threshold = 0.01; // 1% change threshold
    
    return (
      Math.abs(newMetrics.totalMinted - this.lastMetrics.totalMinted) > 0 ||
      Math.abs(newMetrics.totalRevenue - this.lastMetrics.totalRevenue) > threshold ||
      newMetrics.activeCollections !== this.lastMetrics.activeCollections ||
      Math.abs(newMetrics.currentMintRate - this.lastMetrics.currentMintRate) > 0.1
    );
  }

  /**
   * Check for new mints
   */
  private async checkForNewMints(): Promise<void> {
    Object.keys(CANDY_MACHINE_CONFIGS).forEach(collectionId => {
      const collection = collectionId as CollectionType;
      const lastChecked = localStorage.getItem(`vntg_last_mint_check_${collection}`) || '0';
      const currentTime = Date.now();
      
      // Simulate new mints based on activity level
      const mintProbability = this.getMintProbability(collection);
      
      if (Math.random() < mintProbability) {
        this.simulateNewMint(collection);
      }
      
      localStorage.setItem(`vntg_last_mint_check_${collection}`, currentTime.toString());
    });
  }

  /**
   * Simulate new mint (for demo purposes)
   */
  private simulateNewMint(collection: CollectionType): void {
    const currentMinted = parseInt(localStorage.getItem(`${collection}_minted`) || '0');
    const config = CANDY_MACHINE_CONFIGS[collection];
    
    if (currentMinted >= config.supply) return;

    const currentPhase = localStorage.getItem(`vntg_current_phase_${collection}`) || 'public';
    const price = parseFloat(localStorage.getItem(`vntg_price_${collection}`) || config.price.toString());

    const mintEvent: MintEvent = {
      collection,
      timestamp: Date.now(),
      walletAddress: this.generateRandomWallet(),
      phase: currentPhase as any,
      price,
      txSignature: this.generateTransactionSignature(),
      mintNumber: currentMinted + 1
    };

    // Update local storage
    localStorage.setItem(`${collection}_minted`, (currentMinted + 1).toString());
    
    // Update phase-specific minting
    if (currentPhase !== 'ended') {
      const phaseMinted = parseInt(localStorage.getItem(`vntg_phase_${currentPhase}_minted_${collection}`) || '0');
      localStorage.setItem(`vntg_phase_${currentPhase}_minted_${collection}`, (phaseMinted + 1).toString());
    }

    // Add to mint history
    this.mintHistory.push(mintEvent);
    
    // Keep only recent history (last 1000 mints)
    if (this.mintHistory.length > 1000) {
      this.mintHistory = this.mintHistory.slice(-1000);
    }

    // Store mint history
    const collectionHistory = JSON.parse(localStorage.getItem(`vntg_mint_history_${collection}`) || '[]');
    collectionHistory.push(mintEvent.timestamp);
    localStorage.setItem(`vntg_mint_history_${collection}`, JSON.stringify(collectionHistory.slice(-100)));

    // Broadcast mint event
    this.broadcastEvent('mint', mintEvent);

    console.log(`🎯 New mint: ${collection} #${mintEvent.mintNumber} for ${price} SOL`);
  }

  /**
   * Get mint probability for a collection (simulated)
   */
  private getMintProbability(collection: CollectionType): number {
    const isActive = localStorage.getItem(`vntg_active_${collection}`) !== 'false';
    const isPaused = localStorage.getItem(`vntg_paused_${collection}`) === 'true';
    const currentPhase = localStorage.getItem(`vntg_current_phase_${collection}`);
    
    if (!isActive || isPaused || currentPhase === 'ended') {
      return 0;
    }

    // Base probability (per polling interval)
    let probability = 0.1; // 10% chance per interval

    // Adjust based on collection rarity
    switch (collection) {
      case 'legendary':
        probability *= 0.3; // Slower minting for legendary
        break;
      case 'epic':
        probability *= 0.5;
        break;
      case 'rare':
        probability *= 0.8;
        break;
      case 'common':
        probability *= 1.2; // Faster minting for common
        break;
    }

    // Adjust based on phase
    switch (currentPhase) {
      case 'gtd':
        probability *= 1.5; // Higher activity during GTD
        break;
      case 'fcfs':
        probability *= 1.2;
        break;
      case 'public':
        probability *= 0.8;
        break;
    }

    return Math.min(probability, 0.8); // Cap at 80%
  }

  /**
   * Check for phase changes
   */
  private checkForPhaseChanges(): void {
    Object.keys(CANDY_MACHINE_CONFIGS).forEach(collectionId => {
      const collection = collectionId as CollectionType;
      const currentPhase = localStorage.getItem(`vntg_current_phase_${collection}`);
      const lastKnownPhase = localStorage.getItem(`vntg_monitoring_last_phase_${collection}`);
      
      if (currentPhase !== lastKnownPhase) {
        this.broadcastEvent('phase_change', {
          collection,
          oldPhase: lastKnownPhase,
          newPhase: currentPhase,
          timestamp: Date.now()
        });
        
        localStorage.setItem(`vntg_monitoring_last_phase_${collection}`, currentPhase || '');
        console.log(`🔄 Phase change detected: ${collection} → ${currentPhase}`);
      }
    });
  }

  /**
   * Check for price updates
   */
  private checkForPriceUpdates(): void {
    Object.keys(CANDY_MACHINE_CONFIGS).forEach(collectionId => {
      const collection = collectionId as CollectionType;
      const currentPrice = localStorage.getItem(`vntg_price_${collection}`);
      const lastKnownPrice = localStorage.getItem(`vntg_monitoring_last_price_${collection}`);
      
      if (currentPrice !== lastKnownPrice) {
        this.broadcastEvent('price_update', {
          collection,
          oldPrice: parseFloat(lastKnownPrice || '0'),
          newPrice: parseFloat(currentPrice || '0'),
          timestamp: Date.now()
        });
        
        localStorage.setItem(`vntg_monitoring_last_price_${collection}`, currentPrice || '');
        console.log(`💰 Price change detected: ${collection} → ${currentPrice} SOL`);
      }
    });
  }

  /**
   * Load historical data
   */
  private loadHistoricalData(): void {
    try {
      Object.keys(CANDY_MACHINE_CONFIGS).forEach(collectionId => {
        const collection = collectionId as CollectionType;
        const history = JSON.parse(localStorage.getItem(`vntg_mint_history_${collection}`) || '[]');
        
        // Convert timestamps to mint events
        history.forEach((timestamp: number, index: number) => {
          this.mintHistory.push({
            collection,
            timestamp,
            walletAddress: this.generateRandomWallet(),
            phase: 'public', // Simplified for historical data
            price: CANDY_MACHINE_CONFIGS[collection].price,
            mintNumber: index + 1
          });
        });
      });

      console.log(`📚 Loaded ${this.mintHistory.length} historical mint events`);
    } catch (error) {
      console.error('❌ Failed to load historical data:', error);
    }
  }

  /**
   * Calculate peak mint rate
   */
  private calculatePeakMintRate(): number {
    const now = Date.now();
    const intervals = [];
    
    // Check mint rate for each 10-minute interval over the last 2 hours
    for (let i = 0; i < 12; i++) {
      const intervalStart = now - ((i + 1) * 10 * 60 * 1000);
      const intervalEnd = now - (i * 10 * 60 * 1000);
      
      const intervalMints = this.mintHistory.filter(mint => 
        mint.timestamp >= intervalStart && mint.timestamp < intervalEnd
      );
      
      intervals.push(intervalMints.length / 10); // mints per minute
    }
    
    return Math.max(...intervals, 0);
  }

  /**
   * Calculate average transaction time (simulated)
   */
  private calculateAvgTransactionTime(): number {
    // Simulate varying transaction times based on network load
    const baseTime = 2.5; // seconds
    const networkLoad = Math.random() * 0.5; // 0-50% additional load
    return baseTime + networkLoad;
  }

  /**
   * Calculate error rate (simulated)
   */
  private calculateErrorRate(): number {
    // Simulate low error rate (0-5%)
    return Math.random() * 0.05;
  }

  /**
   * Broadcast event to all handlers
   */
  private broadcastEvent(type: string, payload: any): void {
    this.eventHandlers.forEach(handler => {
      try {
        handler({ type: type as any, payload });
      } catch (error) {
        console.error('❌ Event handler error:', error);
      }
    });
  }

  /**
   * Generate random wallet address
   */
  private generateRandomWallet(): string {
    const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let address = '';
    for (let i = 0; i < 44; i++) {
      address += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return address;
  }

  /**
   * Generate transaction signature
   */
  private generateTransactionSignature(): string {
    const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let signature = '';
    for (let i = 0; i < 88; i++) {
      signature += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return signature;
  }

  /**
   * Get collection metrics
   */
  getCollectionMetrics(): CollectionMetrics[] {
    return Object.entries(CANDY_MACHINE_CONFIGS).map(([id, config]) => {
      const collection = id as CollectionType;
      const minted = parseInt(localStorage.getItem(`${collection}_minted`) || '0');
      const price = parseFloat(localStorage.getItem(`vntg_price_${collection}`) || config.price.toString());
      const currentPhase = localStorage.getItem(`vntg_current_phase_${collection}`) || 'ended';
      
      // Calculate mint rate for this collection
      const now = Date.now();
      const recentMints = this.mintHistory.filter(mint => 
        mint.collection === collection && now - mint.timestamp < 10 * 60 * 1000
      );
      const mintRate = recentMints.length / 10;
      
      // Get last mint time
      const lastMintTime = recentMints.length > 0 
        ? Math.max(...recentMints.map(m => m.timestamp))
        : 0;

      // Calculate phase progress
      let phaseProgress = 0;
      if (currentPhase !== 'ended') {
        const phaseMinted = parseInt(localStorage.getItem(`vntg_phase_${currentPhase}_minted_${collection}`) || '0');
        const phaseSupply = currentPhase === 'gtd' ? 500 : currentPhase === 'fcfs' ? 750 : config.supply - 1250;
        phaseProgress = (phaseMinted / phaseSupply) * 100;
      }

      return {
        collection,
        minted,
        supply: config.supply,
        revenue: minted * price,
        currentPhase,
        mintRate,
        lastMintTime,
        phaseProgress
      };
    });
  }

  /**
   * Get recent mint events
   */
  getRecentMints(limit = 50): MintEvent[] {
    return this.mintHistory
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /**
   * Get mint events for a specific collection
   */
  getCollectionMints(collection: CollectionType, limit = 20): MintEvent[] {
    return this.mintHistory
      .filter(mint => mint.collection === collection)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }
}

// Export singleton instance
let liveMonitoring: LiveMonitoringSystem | null = null;

export const getLiveMonitoringSystem = (useWebSocket = false): LiveMonitoringSystem => {
  if (!liveMonitoring) {
    liveMonitoring = new LiveMonitoringSystem(useWebSocket);
  }
  return liveMonitoring;
};

export default LiveMonitoringSystem;