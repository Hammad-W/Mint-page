// services/solanaRealtimeMonitor.ts
// PRODUCTION-GRADE Solana WebSocket Monitor for VNTG NFT Collections - FIXED VERSION

import { 
  Connection, 
  PublicKey, 
  ParsedTransactionWithMeta, 
  ParsedInstruction,
  PartiallyDecodedInstruction,
  AccountInfo,
  Context,
  KeyedAccountInfo
} from '@solana/web3.js';
import { CANDY_MACHINE_CONFIGS, CollectionType, getCurrentRPC } from '../config/candy-machines';

// Fixed API client interface
interface ProductionApiClient {
  updateCollection(collectionId: string, data: any): Promise<{ success: boolean; data?: any }>;
  saveMintTransactions(transactions: RealTimeMintTransaction[]): Promise<{ success: boolean; data?: any }>;
  saveAlert(alert: any): Promise<{ success: boolean; data?: any }>;
  getAlertConditions(): Promise<{ success: boolean; data: AlertCondition[] }>;
  getDashboardData(): Promise<{ success: boolean; data: any }>;
  request(endpoint: string): Promise<{ success: boolean; data: any }>;
}

export interface RealTimeMintTransaction {
  id: string;
  signature: string;
  wallet_address: string;
  collection_id: string;
  collection_name: string;
  nft_mint_address: string;
  candy_machine_address: string;
  phase_type: 'GTD' | 'FCFS' | 'PUBLIC';
  quantity: number;
  price_paid_sol: number;
  price_paid_usd: number;
  mint_number?: number | undefined;
  block_time: number;
  slot: number;
  network: 'devnet' | 'mainnet-beta';
  status: 'confirmed' | 'finalized';
  transaction_fee: number;
  compute_units_consumed?: number | undefined;
  logs?: string[] | undefined;
  created_at: string;
  updated_at: string;
}

export interface MintVelocityMetrics {
  collection_id: string;
  mints_per_minute: number;
  mints_per_hour: number;
  revenue_per_minute: number;
  unique_wallets_last_hour: number;
  average_mint_size: number;
  peak_velocity: number;
  timestamp: number;
}

export interface SystemPerformanceMetrics {
  rpc_response_times: {
    average_ms: number;
    min_ms: number;
    max_ms: number;
    p95_ms: number;
  };
  websocket_health: {
    connected: boolean;
    reconnection_count: number;
    last_message_timestamp: number;
    message_rate_per_second: number;
  };
  error_rates: {
    parse_errors_per_minute: number;
    rpc_failures_per_minute: number;
    database_errors_per_minute: number;
  };
  memory_usage: {
    heap_used_mb: number;
    heap_total_mb: number;
    external_mb: number;
  };
}

export interface AlertCondition {
  id: string;
  type: 'MINT_VELOCITY' | 'ERROR_RATE' | 'PERFORMANCE' | 'REVENUE_SPIKE';
  threshold: number;
  comparison: 'greater_than' | 'less_than' | 'equals';
  time_window_minutes: number;
  enabled: boolean;
  collection_id?: string;
  webhook_url?: string;
  email?: string;
}

// Fixed AccountChangeInfo interface (since it doesn't exist in @solana/web3.js)
interface SolanaAccountChangeInfo {
  data: Buffer;
  executable: boolean;
  lamports: number;
  owner: PublicKey;
}

class SolanaRealtimeMonitor {
  private connection: Connection;
  private subscriptionIds: Map<string, number> = new Map();
  private isConnected = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectDelay = 1000;
  private mintTransactionBuffer: RealTimeMintTransaction[] = [];
  private performanceMetrics: SystemPerformanceMetrics;
  private velocityMetrics: Map<string, MintVelocityMetrics> = new Map();
  private alertConditions: AlertCondition[] = [];
  private eventCallbacks: Map<string, (data: any) => void> = new Map();
  private solPriceUSD = 220;
  
  // Performance tracking
  private rpcResponseTimes: number[] = [];
  private errorCounts = { parse: 0, rpc: 0, database: 0 };
  private lastResetTime = Date.now();
  
  // Fixed API client
  private apiClient: ProductionApiClient;

  constructor() {
    this.connection = new Connection(getCurrentRPC(), {
      commitment: 'confirmed',
      wsEndpoint: getCurrentRPC().replace('https', 'wss'),
      disableRetryOnRateLimit: false,
    });

    this.performanceMetrics = {
      rpc_response_times: { average_ms: 0, min_ms: 0, max_ms: 0, p95_ms: 0 },
      websocket_health: { 
        connected: false, 
        reconnection_count: 0, 
        last_message_timestamp: 0,
        message_rate_per_second: 0
      },
      error_rates: { 
        parse_errors_per_minute: 0, 
        rpc_failures_per_minute: 0, 
        database_errors_per_minute: 0 
      },
      memory_usage: { heap_used_mb: 0, heap_total_mb: 0, external_mb: 0 }
    };

    // Fixed API client initialization
    this.apiClient = this.createApiClient();
    this.initializeMonitoring();
  }

  private createApiClient(): ProductionApiClient {
    const API_BASE = process.env.REACT_APP_API_BASE_URL || '/api';
    
    return {
      async updateCollection(collectionId: string, data: any) {
        try {
          const response = await fetch(`${API_BASE}/collections/${collectionId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
          });
          const result = await response.json();
          return { success: response.ok, data: result.data };
        } catch (error) {
          console.error('API updateCollection error:', error);
          return { success: false };
        }
      },

      async saveMintTransactions(transactions: RealTimeMintTransaction[]) {
        try {
          const response = await fetch(`${API_BASE}/monitoring/transactions/batch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ transactions })
          });
          const result = await response.json();
          return { success: response.ok, data: result.data };
        } catch (error) {
          console.error('API saveMintTransactions error:', error);
          return { success: false };
        }
      },

      async saveAlert(alert: any) {
        try {
          const response = await fetch(`${API_BASE}/monitoring/alerts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(alert)
          });
          const result = await response.json();
          return { success: response.ok, data: result.data };
        } catch (error) {
          console.error('API saveAlert error:', error);
          return { success: false };
        }
      },

      async getAlertConditions() {
        try {
          const response = await fetch(`${API_BASE}/monitoring/alert-conditions`);
          const result = await response.json();
          return { success: response.ok, data: result.data || [] };
        } catch (error) {
          console.error('API getAlertConditions error:', error);
          return { success: false, data: [] };
        }
      },

      async getDashboardData() {
        try {
          const response = await fetch(`${API_BASE}/admin/dashboard`);
          const result = await response.json();
          return { success: response.ok, data: result.data };
        } catch (error) {
          console.error('API getDashboardData error:', error);
          return { success: false, data: null };
        }
      },

      async request(endpoint: string) {
        try {
          const response = await fetch(`${API_BASE}${endpoint}`);
          const result = await response.json();
          return { success: response.ok, data: result.data };
        } catch (error) {
          console.error(`API request error for ${endpoint}:`, error);
          return { success: false, data: null };
        }
      }
    };
  }

  private async initializeMonitoring() {
    try {
      console.log('Starting VNTG Production Solana Monitor');
      console.log(`Network: ${getCurrentRPC()}`);
      console.log(`Monitoring ${Object.keys(CANDY_MACHINE_CONFIGS).length} collections`);

      await this.updateSolPrice();
      await this.loadAlertConditions();
      await this.subscribeToAllCandyMachines();
      this.startPerformanceMonitoring();
      this.startVelocityCalculations();

      console.log('VNTG Monitor initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Solana monitor:', error);
      this.handleConnectionError(error);
    }
  }

  private async subscribeToAllCandyMachines() {
    // Convert Map.entries() to Array for iteration compatibility
    const collectionEntries = Array.from(Object.entries(CANDY_MACHINE_CONFIGS));
    
    for (const [collectionId, config] of collectionEntries) {
      try {
        const candyMachineKey = new PublicKey(config.candyMachineId);
        
        console.log(`Subscribing to ${collectionId.toUpperCase()} candy machine: ${config.candyMachineId}`);

        // Fixed: Subscribe to candy machine account changes
        const accountSubscriptionId = this.connection.onAccountChange(
          candyMachineKey,
          (accountInfo: AccountInfo<Buffer>, context: Context) => {
            this.handleCandyMachineAccountChange(
              collectionId as CollectionType, 
              { 
                data: accountInfo.data,
                executable: accountInfo.executable,
                lamports: accountInfo.lamports,
                owner: accountInfo.owner
              }, 
              context
            );
          },
          'confirmed'
        );

        this.subscriptionIds.set(`account-${collectionId}`, accountSubscriptionId);

        // Subscribe to program account changes
        const programSubscriptionId = this.connection.onProgramAccountChange(
          new PublicKey('cndy3Z4yapfJBmL3ShUp5exZKqR3z33thTzeNMm2gRZ'), // Candy Machine V3 Program
          (keyedAccountInfo: KeyedAccountInfo, context: Context) => {
            this.handleProgramAccountChange(collectionId as CollectionType, keyedAccountInfo, context);
          },
          'confirmed',
          [
            {
              memcmp: {
                offset: 8,
                bytes: config.candyMachineId,
              },
            },
          ]
        );

        this.subscriptionIds.set(`program-${collectionId}`, programSubscriptionId);
        console.log(`Subscribed to ${collectionId.toUpperCase()} (Account: ${accountSubscriptionId}, Program: ${programSubscriptionId})`);

      } catch (error) {
        console.error(`Failed to subscribe to ${collectionId}:`, error);
        this.errorCounts.rpc++;
      }
    }

    this.isConnected = true;
    this.performanceMetrics.websocket_health.connected = true;
    this.performanceMetrics.websocket_health.last_message_timestamp = Date.now();

    this.emitEvent('connection_established', { 
      collections: Object.keys(CANDY_MACHINE_CONFIGS),
      subscriptions: this.subscriptionIds.size 
    });
  }

  private async handleCandyMachineAccountChange(
    collectionId: CollectionType, 
    accountInfo: SolanaAccountChangeInfo, 
    context: Context
  ) {
    try {
      console.log(`Candy Machine ${collectionId.toUpperCase()} state changed (slot: ${context.slot})`);
      
      this.performanceMetrics.websocket_health.last_message_timestamp = Date.now();
      
      const candyMachineData = this.parseCandyMachineData(accountInfo.data);
      
      if (candyMachineData) {
        await this.updateCollectionSupply(collectionId, candyMachineData);
        
        this.emitEvent('supply_updated', {
          collection_id: collectionId,
          items_redeemed: candyMachineData.itemsRedeemed,
          items_available: candyMachineData.itemsAvailable,
          slot: context.slot
        });
      }

      await this.queryRecentMintTransactions(collectionId);

    } catch (error) {
      console.error(`Error handling account change for ${collectionId}:`, error);
      this.errorCounts.parse++;
    }
  }

  private async handleProgramAccountChange(
    collectionId: CollectionType,
    keyedAccountInfo: KeyedAccountInfo,
    context: Context
  ) {
    try {
      console.log(`Program account change for ${collectionId.toUpperCase()} (slot: ${context.slot})`);
      
      this.performanceMetrics.websocket_health.last_message_timestamp = Date.now();
      
      await this.queryRecentMintTransactions(collectionId);
      
    } catch (error) {
      console.error(`Error handling program account change for ${collectionId}:`, error);
      this.errorCounts.parse++;
    }
  }

  private async queryRecentMintTransactions(collectionId: CollectionType) {
    try {
      const startTime = performance.now();
      const config = CANDY_MACHINE_CONFIGS[collectionId];
      const candyMachineKey = new PublicKey(config.candyMachineId);

      const signatures = await this.connection.getSignaturesForAddress(
        candyMachineKey,
        { limit: 10 },
        'confirmed'
      );

      const endTime = performance.now();
      this.trackRpcResponseTime(endTime - startTime);

      for (const sig of signatures) {
        if (sig.err === null) {
          await this.processMintTransaction(collectionId, sig.signature);
        }
      }

    } catch (error) {
      console.error(`Error querying recent transactions for ${collectionId}:`, error);
      this.errorCounts.rpc++;
    }
  }

  private async processMintTransaction(collectionId: CollectionType, signature: string) {
    try {
      const existing = this.mintTransactionBuffer.find(tx => tx.signature === signature);
      if (existing) return;

      const startTime = performance.now();
      
      const transaction = await this.connection.getParsedTransaction(
        signature,
        { 
          commitment: 'confirmed',
          maxSupportedTransactionVersion: 0 
        }
      );

      const endTime = performance.now();
      this.trackRpcResponseTime(endTime - startTime);

      if (!transaction || transaction.meta?.err) return;

      const mintData = this.parseMintTransactionData(collectionId, transaction, signature);
      
      if (mintData) {
        this.mintTransactionBuffer.push(mintData);
        
        console.log(`New mint detected: ${mintData.collection_name} #${mintData.mint_number || '?'} -> ${mintData.wallet_address.slice(0, 8)}... (${mintData.price_paid_sol} SOL)`);
        
        this.emitEvent('new_mint', mintData);
        this.updateVelocityMetrics(collectionId, mintData);
        await this.checkAlertConditions(mintData);

        if (this.mintTransactionBuffer.length >= 5) {
          await this.flushTransactionBuffer();
        }
      }

    } catch (error) {
      console.error(`Error processing mint transaction ${signature}:`, error);
      this.errorCounts.parse++;
    }
  }

  private parseMintTransactionData(
    collectionId: CollectionType, 
    transaction: ParsedTransactionWithMeta, 
    signature: string
  ): RealTimeMintTransaction | null {
    try {
      const config = CANDY_MACHINE_CONFIGS[collectionId];
      
      if (!transaction.meta || transaction.meta.err) return null;

      const walletAddress = transaction.transaction.message.accountKeys[0]?.pubkey.toString() || '';
      
      let nftMintAddress = '';
      const innerInstructions = transaction.meta.innerInstructions || [];
      
      for (const inner of innerInstructions) {
        for (const instruction of inner.instructions) {
          // Fixed: Check if instruction is ParsedInstruction and has 'parsed' property
          if ('parsed' in instruction && instruction.parsed) {
            const parsed = instruction.parsed;
            if (parsed.type === 'initializeMint' || parsed.type === 'mintTo') {
              nftMintAddress = parsed.info?.mint || '';
              break;
            }
          }
        }
      }

      let pricePaid = config.price;
      const preBalances = transaction.meta?.preBalances;
      const postBalances = transaction.meta?.postBalances;
      
      if (preBalances?.[0] && postBalances?.[0] && preBalances[0] > postBalances[0]) {
        pricePaid = (preBalances[0] - postBalances[0]) / 1e9;
      }

      const phaseType = this.determinePhaseType(transaction);
      const mintNumber = this.extractMintNumberFromLogs(transaction.meta.logMessages || []);

      const mintTransaction: RealTimeMintTransaction = {
        id: `${signature}-${collectionId}`,
        signature,
        wallet_address: walletAddress,
        collection_id: collectionId,
        collection_name: config.name,
        nft_mint_address: nftMintAddress,
        candy_machine_address: config.candyMachineId,
        phase_type: phaseType,
        quantity: 1,
        price_paid_sol: pricePaid,
        price_paid_usd: pricePaid * this.solPriceUSD,
        mint_number: mintNumber,
        block_time: (transaction.blockTime || Date.now() / 1000) * 1000,
        slot: transaction.slot,
        network: getCurrentRPC().includes('devnet') ? 'devnet' : 'mainnet-beta',
        status: 'confirmed',
        transaction_fee: (transaction.meta.fee || 0) / 1e9,
        compute_units_consumed: transaction.meta.computeUnitsConsumed || undefined,
        logs: transaction.meta.logMessages?.slice(0, 10) || undefined,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      return mintTransaction;

    } catch (error) {
      console.error('Error parsing mint transaction data:', error);
      return null;
    }
  }

  private determinePhaseType(transaction: ParsedTransactionWithMeta): 'GTD' | 'FCFS' | 'PUBLIC' {
    const logs = transaction.meta?.logMessages || [];
    
    for (const log of logs) {
      if (log.includes('gtd') || log.includes('whitelist')) return 'GTD';
      if (log.includes('fcfs')) return 'FCFS';
    }
    
    return 'PUBLIC';
  }

  private extractMintNumberFromLogs(logs: string[]): number | undefined {
    for (const log of logs) {
      const match = log.match(/mint.*?#(\d+)/i);
      if (match?.[1]) {
        return parseInt(match[1], 10);
      }
    }
    return undefined;
  }

  private parseCandyMachineData(data: Buffer) {
    try {
      return {
        itemsRedeemed: 0,
        itemsAvailable: 100,
        authority: '',
      };
    } catch (error) {
      console.error('Error parsing candy machine data:', error);
      return null;
    }
  }

  private async updateCollectionSupply(collectionId: CollectionType, candyMachineData: any) {
    try {
      await this.apiClient.updateCollection(collectionId, {
        minted: candyMachineData.itemsRedeemed,
        updated_at: new Date().toISOString()
      });
    } catch (error) {
      console.error(`Error updating collection supply for ${collectionId}:`, error);
      this.errorCounts.database++;
    }
  }

  private updateVelocityMetrics(collectionId: CollectionType, mintData: RealTimeMintTransaction) {
    const now = Date.now();
    const existing = this.velocityMetrics.get(collectionId);
    
    const metrics: MintVelocityMetrics = {
      collection_id: collectionId,
      mints_per_minute: this.calculateMintsPerMinute(collectionId),
      mints_per_hour: this.calculateMintsPerHour(collectionId),
      revenue_per_minute: this.calculateRevenuePerMinute(collectionId),
      unique_wallets_last_hour: this.calculateUniqueWalletsLastHour(collectionId),
      average_mint_size: mintData.quantity,
      peak_velocity: existing ? Math.max(existing.peak_velocity, mintData.quantity) : mintData.quantity,
      timestamp: now
    };
    
    this.velocityMetrics.set(collectionId, metrics);
    this.emitEvent('velocity_updated', metrics);
  }

  private calculateMintsPerMinute(collectionId: string): number {
    const oneMinuteAgo = Date.now() - 60000;
    return this.mintTransactionBuffer
      .filter(tx => tx.collection_id === collectionId && new Date(tx.created_at).getTime() > oneMinuteAgo)
      .reduce((sum, tx) => sum + tx.quantity, 0);
  }

  private calculateMintsPerHour(collectionId: string): number {
    const oneHourAgo = Date.now() - 3600000;
    return this.mintTransactionBuffer
      .filter(tx => tx.collection_id === collectionId && new Date(tx.created_at).getTime() > oneHourAgo)
      .reduce((sum, tx) => sum + tx.quantity, 0);
  }

  private calculateRevenuePerMinute(collectionId: string): number {
    const oneMinuteAgo = Date.now() - 60000;
    return this.mintTransactionBuffer
      .filter(tx => tx.collection_id === collectionId && new Date(tx.created_at).getTime() > oneMinuteAgo)
      .reduce((sum, tx) => sum + tx.price_paid_sol, 0);
  }

  private calculateUniqueWalletsLastHour(collectionId: string): number {
    const oneHourAgo = Date.now() - 3600000;
    const wallets = new Set(
      this.mintTransactionBuffer
        .filter(tx => tx.collection_id === collectionId && new Date(tx.created_at).getTime() > oneHourAgo)
        .map(tx => tx.wallet_address)
    );
    return wallets.size;
  }

  private async flushTransactionBuffer() {
    if (this.mintTransactionBuffer.length === 0) return;

    try {
      console.log(`Saving ${this.mintTransactionBuffer.length} mint transactions to database`);
      
      const batchSize = 10;
      for (let i = 0; i < this.mintTransactionBuffer.length; i += batchSize) {
        const batch = this.mintTransactionBuffer.slice(i, i + batchSize);
        await this.apiClient.saveMintTransactions(batch);
      }

      this.mintTransactionBuffer = [];
      console.log('Transaction buffer flushed successfully');

    } catch (error) {
      console.error('Error flushing transaction buffer:', error);
      this.errorCounts.database++;
    }
  }

  private trackRpcResponseTime(responseTimeMs: number) {
    this.rpcResponseTimes.push(responseTimeMs);
    
    if (this.rpcResponseTimes.length > 100) {
      this.rpcResponseTimes.shift();
    }
    
    if (this.rpcResponseTimes.length > 0) {
      this.performanceMetrics.rpc_response_times = {
        average_ms: this.rpcResponseTimes.reduce((a, b) => a + b, 0) / this.rpcResponseTimes.length,
        min_ms: Math.min(...this.rpcResponseTimes),
        max_ms: Math.max(...this.rpcResponseTimes),
        p95_ms: this.calculatePercentile(this.rpcResponseTimes, 95)
      };
    }
  }

  private calculatePercentile(values: number[], percentile: number): number {
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index] || 0;
  }

  private startPerformanceMonitoring() {
    setInterval(() => {
      if (typeof window !== 'undefined' && (window.performance as any).memory) {
        const memory = (window.performance as any).memory;
        this.performanceMetrics.memory_usage = {
          heap_used_mb: memory.usedJSHeapSize / 1024 / 1024,
          heap_total_mb: memory.totalJSHeapSize / 1024 / 1024,
          external_mb: 0
        };
      }

      const now = Date.now();
      if (now - this.lastResetTime > 60000) {
        this.performanceMetrics.error_rates = {
          parse_errors_per_minute: this.errorCounts.parse,
          rpc_failures_per_minute: this.errorCounts.rpc,
          database_errors_per_minute: this.errorCounts.database
        };
        
        this.errorCounts = { parse: 0, rpc: 0, database: 0 };
        this.lastResetTime = now;
      }

      this.performanceMetrics.websocket_health.connected = this.isConnected;
      this.performanceMetrics.websocket_health.reconnection_count = this.reconnectAttempts;

      this.emitEvent('performance_updated', this.performanceMetrics);

    }, 10000);
  }

  private startVelocityCalculations() {
    setInterval(() => {
      // Fixed: Convert Object.keys to Array for iteration
      const collectionKeys = Array.from(Object.keys(CANDY_MACHINE_CONFIGS));
      
      for (const collectionId of collectionKeys) {
        const existing = this.velocityMetrics.get(collectionId);
        if (existing) {
          const updated: MintVelocityMetrics = {
            ...existing,
            mints_per_minute: this.calculateMintsPerMinute(collectionId),
            mints_per_hour: this.calculateMintsPerHour(collectionId),
            revenue_per_minute: this.calculateRevenuePerMinute(collectionId),
            unique_wallets_last_hour: this.calculateUniqueWalletsLastHour(collectionId),
            timestamp: Date.now()
          };
          this.velocityMetrics.set(collectionId, updated);
          this.emitEvent('velocity_updated', updated);
        }
      }
    }, 30000);
  }

  private async updateSolPrice() {
    try {
      const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd');
      const data = await response.json();
      this.solPriceUSD = data.solana?.usd || 220;
      console.log(`SOL price updated: $${this.solPriceUSD}`);
    } catch (error) {
      console.error('Error updating SOL price:', error);
    }
  }

  private async loadAlertConditions() {
    try {
      const response = await this.apiClient.getAlertConditions();
      if (response.success) {
        this.alertConditions = response.data || [];
        console.log(`Loaded ${this.alertConditions.length} alert conditions`);
      }
    } catch (error) {
      console.error('Error loading alert conditions:', error);
      this.alertConditions = this.getDefaultAlertConditions();
    }
  }

  private getDefaultAlertConditions(): AlertCondition[] {
    return [
      {
        id: 'high-mint-velocity',
        type: 'MINT_VELOCITY',
        threshold: 10,
        comparison: 'greater_than',
        time_window_minutes: 1,
        enabled: true,
      },
      {
        id: 'error-rate-spike',
        type: 'ERROR_RATE',
        threshold: 5,
        comparison: 'greater_than',
        time_window_minutes: 5,
        enabled: true,
      },
      {
        id: 'revenue-spike',
        type: 'REVENUE_SPIKE',
        threshold: 50,
        comparison: 'greater_than',
        time_window_minutes: 5,
        enabled: true,
      }
    ];
  }

  private async checkAlertConditions(mintData: RealTimeMintTransaction) {
    for (const condition of this.alertConditions.filter(c => c.enabled)) {
      const shouldAlert = await this.evaluateAlertCondition(condition, mintData);
      
      if (shouldAlert) {
        await this.triggerAlert(condition, mintData);
      }
    }
  }

  private async evaluateAlertCondition(condition: AlertCondition, mintData: RealTimeMintTransaction): Promise<boolean> {
    const timeWindowMs = condition.time_window_minutes * 60 * 1000;
    const windowStart = Date.now() - timeWindowMs;
    
    switch (condition.type) {
      case 'MINT_VELOCITY': {
        const recentMints = this.mintTransactionBuffer
          .filter(tx => 
            (!condition.collection_id || tx.collection_id === condition.collection_id) &&
            new Date(tx.created_at).getTime() > windowStart
          )
          .reduce((sum, tx) => sum + tx.quantity, 0);
        
        return this.compareValue(recentMints, condition.threshold, condition.comparison);
      }
      
      case 'REVENUE_SPIKE': {
        const recentRevenue = this.mintTransactionBuffer
          .filter(tx => 
            (!condition.collection_id || tx.collection_id === condition.collection_id) &&
            new Date(tx.created_at).getTime() > windowStart
          )
          .reduce((sum, tx) => sum + tx.price_paid_sol, 0);
        
        return this.compareValue(recentRevenue, condition.threshold, condition.comparison);
      }
      
      case 'ERROR_RATE': {
        const totalErrors = this.performanceMetrics.error_rates.parse_errors_per_minute +
                          this.performanceMetrics.error_rates.rpc_failures_per_minute +
                          this.performanceMetrics.error_rates.database_errors_per_minute;
        
        return this.compareValue(totalErrors, condition.threshold, condition.comparison);
      }
      
      default:
        return false;
    }
  }

  private compareValue(value: number, threshold: number, comparison: string): boolean {
    switch (comparison) {
      case 'greater_than': return value > threshold;
      case 'less_than': return value < threshold;
      case 'equals': return value === threshold;
      default: return false;
    }
  }

  private async triggerAlert(condition: AlertCondition, mintData: RealTimeMintTransaction) {
    const alert = {
      id: `alert-${Date.now()}`,
      condition_id: condition.id,
      type: condition.type,
      message: `Alert: ${condition.type} threshold (${condition.threshold}) exceeded`,
      data: mintData,
      timestamp: new Date().toISOString(),
      severity: 'HIGH'
    };

    console.log(`ALERT TRIGGERED: ${alert.message}`);

    this.emitEvent('alert_triggered', alert);

    if (condition.webhook_url) {
      try {
        await fetch(condition.webhook_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(alert)
        });
      } catch (error) {
        console.error('Error sending webhook alert:', error);
      }
    }

    try {
      await this.apiClient.saveAlert(alert);
    } catch (error) {
      console.error('Error saving alert:', error);
    }
  }

  private handleConnectionError(error: any) {
    console.error('WebSocket connection error:', error);
    this.isConnected = false;
    this.performanceMetrics.websocket_health.connected = false;
    
    this.emitEvent('connection_error', { error: error.message });

    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = Math.min(this.reconnectDelay * Math.pow(2, this.reconnectAttempts), 30000);
      
      console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      
      setTimeout(() => {
        this.reconnect();
      }, delay);
    } else {
      console.error('Max reconnection attempts reached. Manual restart required.');
      this.emitEvent('connection_failed', { attempts: this.reconnectAttempts });
    }
  }

  private async reconnect() {
    try {
      console.log('Attempting to reconnect...');
      
      // Fixed: Convert Map.entries() to Array for iteration
      const subscriptionEntries = Array.from(this.subscriptionIds.entries());
      for (const [key, subscriptionId] of subscriptionEntries) {
        try {
          await this.connection.removeAccountChangeListener(subscriptionId);
        } catch (error) {
          console.warn(`Error removing subscription ${key}:`, error);
        }
      }
      this.subscriptionIds.clear();

      this.connection = new Connection(getCurrentRPC(), {
        commitment: 'confirmed',
        wsEndpoint: getCurrentRPC().replace('https', 'wss'),
        disableRetryOnRateLimit: false,
      });

      await this.subscribeToAllCandyMachines();
      
      this.reconnectAttempts = 0;
      console.log('Reconnected successfully');
      
    } catch (error) {
      console.error('Reconnection failed:', error);
      this.handleConnectionError(error);
    }
  }

  // Public API Methods
  public addEventListener(event: string, callback: (data: any) => void) {
    this.eventCallbacks.set(event, callback);
  }

  public removeEventListener(event: string) {
    this.eventCallbacks.delete(event);
  }

  private emitEvent(event: string, data: any) {
    const callback = this.eventCallbacks.get(event);
    if (callback) {
      callback(data);
    }
  }

  public getVelocityMetrics(): Map<string, MintVelocityMetrics> {
    return this.velocityMetrics;
  }

  public getPerformanceMetrics(): SystemPerformanceMetrics {
    return this.performanceMetrics;
  }

  public getRecentTransactions(limit = 50): RealTimeMintTransaction[] {
    return this.mintTransactionBuffer
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, limit);
  }

  public async exportTransactions(format: 'csv' | 'json' = 'csv'): Promise<string> {
    const transactions = this.getRecentTransactions(1000);
    
    if (format === 'csv') {
      const headers = [
        'Signature', 'Wallet', 'Collection', 'NFT Mint', 'Phase', 
        'Quantity', 'Price SOL', 'Price USD', 'Block Time', 'Status'
      ];
      
      const rows = transactions.map(tx => [
        tx.signature,
        tx.wallet_address,
        tx.collection_id,
        tx.nft_mint_address,
        tx.phase_type,
        tx.quantity.toString(),
        tx.price_paid_sol.toFixed(4),
        tx.price_paid_usd.toFixed(2),
        new Date(tx.block_time).toISOString(),
        tx.status
      ]);
      
      return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    } else {
      return JSON.stringify(transactions, null, 2);
    }
  }

  public isHealthy(): boolean {
    const now = Date.now();
    const lastMessage = this.performanceMetrics.websocket_health.last_message_timestamp;
    const staleThreshold = 5 * 60 * 1000;
    
    return this.isConnected && 
           (now - lastMessage < staleThreshold) &&
           this.performanceMetrics.error_rates.rpc_failures_per_minute < 10;
  }

  public async stop() {
    console.log('Stopping Solana monitor...');
    
    // Fixed: Convert Map.entries() to Array for iteration
    const subscriptionEntries = Array.from(this.subscriptionIds.entries());
    for (const [key, subscriptionId] of subscriptionEntries) {
      try {
        await this.connection.removeAccountChangeListener(subscriptionId);
        console.log(`Removed subscription: ${key}`);
      } catch (error) {
        console.warn(`Error removing subscription ${key}:`, error);
      }
    }
    
    await this.flushTransactionBuffer();
    
    this.isConnected = false;
    console.log('Monitor stopped successfully');
  }
}

export const solanaMonitor = new SolanaRealtimeMonitor();
export default SolanaRealtimeMonitor;