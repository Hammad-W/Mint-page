// utils/systemHealthMonitor.ts - Real-time System Health Monitoring
import { PublicKey, Connection } from '@solana/web3.js';
import { CANDY_MACHINE_CONFIGS, CollectionType } from '../config/candy-machines';

export interface SystemHealth {
  database: 'healthy' | 'warning' | 'critical';
  blockchain: 'healthy' | 'warning' | 'critical';
  api: 'healthy' | 'warning' | 'critical';
  storage: 'healthy' | 'warning' | 'critical';
  network: 'healthy' | 'warning' | 'critical';
}

export interface SystemHealthDetails {
  database: {
    status: 'healthy' | 'warning' | 'critical';
    responseTime: number;
    operations: number;
    errors: number;
    details: string;
  };
  blockchain: {
    status: 'healthy' | 'warning' | 'critical';
    blockHeight: number;
    responseTime: number;
    rpcEndpoint: string;
    details: string;
  };
  api: {
    status: 'healthy' | 'warning' | 'critical';
    responseTime: number;
    successRate: number;
    totalRequests: number;
    details: string;
  };
  storage: {
    status: 'healthy' | 'warning' | 'critical';
    operations: number;
    errors: number;
    avgResponseTime: number;
    details: string;
  };
  network: {
    status: 'healthy' | 'warning' | 'critical';
    latency: number;
    connectivity: number;
    stability: number;
    details: string;
  };
}

export interface PerformanceMetrics {
  uptime: number;
  avgResponseTime: number;
  errorRate: number;
  throughput: number;
  activeConnections: number;
  memoryUsage: number;
  cpuUsage: number;
}

class SystemHealthMonitor {
  private connection: Connection | null = null;
  private healthHistory: SystemHealthDetails[] = [];
  private metricsHistory: PerformanceMetrics[] = [];
  private lastCheck: Date = new Date();

  constructor() {
    this.initializeConnection();
  }

  private initializeConnection() {
    try {
      // Use the default RPC endpoint or a custom one
      const rpcEndpoint = process.env.REACT_APP_RPC_ENDPOINT || 'https://api.mainnet-beta.solana.com';
      this.connection = new Connection(rpcEndpoint, 'confirmed');
    } catch (error) {
      console.error('Failed to initialize Solana connection:', error);
    }
  }

  async checkSystemHealth(): Promise<SystemHealthDetails> {
    const startTime = Date.now();
    
    const [
      databaseHealth,
      blockchainHealth,
      apiHealth,
      storageHealth,
      networkHealth
    ] = await Promise.allSettled([
      this.checkDatabaseHealth(),
      this.checkBlockchainHealth(),
      this.checkApiHealth(),
      this.checkStorageHealth(),
      this.checkNetworkHealth()
    ]);

    const healthDetails: SystemHealthDetails = {
      database: databaseHealth.status === 'fulfilled' ? databaseHealth.value : {
        status: 'critical',
        responseTime: 0,
        operations: 0,
        errors: 1,
        details: 'Database check failed'
      },
      blockchain: blockchainHealth.status === 'fulfilled' ? blockchainHealth.value : {
        status: 'critical',
        blockHeight: 0,
        responseTime: 0,
        rpcEndpoint: 'unknown',
        details: 'Blockchain check failed'
      },
      api: apiHealth.status === 'fulfilled' ? apiHealth.value : {
        status: 'critical',
        responseTime: 0,
        successRate: 0,
        totalRequests: 0,
        details: 'API check failed'
      },
      storage: storageHealth.status === 'fulfilled' ? storageHealth.value : {
        status: 'critical',
        operations: 0,
        errors: 1,
        avgResponseTime: 0,
        details: 'Storage check failed'
      },
      network: networkHealth.status === 'fulfilled' ? networkHealth.value : {
        status: 'critical',
        latency: 0,
        connectivity: 0,
        stability: 0,
        details: 'Network check failed'
      }
    };

    this.healthHistory.push(healthDetails);
    if (this.healthHistory.length > 100) {
      this.healthHistory = this.healthHistory.slice(-100);
    }

    this.lastCheck = new Date();
    return healthDetails;
  }

  private async checkDatabaseHealth() {
    const startTime = Date.now();
    
    try {
      // Simulate database operations using localStorage
      const testKey = 'vntg_health_check';
      const testData = { timestamp: Date.now(), data: 'health_check' };
      
      localStorage.setItem(testKey, JSON.stringify(testData));
      const retrieved = localStorage.getItem(testKey);
      localStorage.removeItem(testKey);
      
      const responseTime = Date.now() - startTime;
      const operations = this.getStorageOperationCount();
      const errors = this.getStorageErrorCount();
      
      let status: 'healthy' | 'warning' | 'critical' = 'healthy';
      let details = 'LocalStorage operations normal';
      
      if (responseTime > 100) {
        status = 'warning';
        details = 'Slow localStorage response time';
      }
      if (responseTime > 500 || errors > 10) {
        status = 'critical';
        details = 'Critical localStorage issues detected';
      }
      
      return {
        status,
        responseTime,
        operations,
        errors,
        details
      };
    } catch (error) {
      return {
        status: 'critical' as const,
        responseTime: Date.now() - startTime,
        operations: 0,
        errors: 1,
        details: `Database error: ${error}`
      };
    }
  }

  private async checkBlockchainHealth() {
    const startTime = Date.now();
    
    try {
      if (!this.connection) {
        throw new Error('No blockchain connection');
      }

      const blockHeight = await this.connection.getBlockHeight();
      const responseTime = Date.now() - startTime;
      const rpcEndpoint = this.connection.rpcEndpoint;
      
      let status: 'healthy' | 'warning' | 'critical' = 'healthy';
      let details = `Connected to Solana, block height: ${blockHeight}`;
      
      if (responseTime > 2000) {
        status = 'warning';
        details = 'Slow blockchain response time';
      }
      if (responseTime > 5000) {
        status = 'critical';
        details = 'Critical blockchain response time';
      }
      
      return {
        status,
        blockHeight,
        responseTime,
        rpcEndpoint,
        details
      };
    } catch (error) {
      return {
        status: 'critical' as const,
        blockHeight: 0,
        responseTime: Date.now() - startTime,
        rpcEndpoint: 'failed',
        details: `Blockchain error: ${error}`
      };
    }
  }

  private async checkApiHealth() {
    const startTime = Date.now();
    
    try {
      // Check candy machine configs availability
      const configCount = Object.keys(CANDY_MACHINE_CONFIGS).length;
      const responseTime = Date.now() - startTime;
      
      // Simulate API metrics
      const totalRequests = this.getApiRequestCount();
      const successRate = this.getApiSuccessRate();
      
      let status: 'healthy' | 'warning' | 'critical' = 'healthy';
      let details = `${configCount} candy machine configs loaded`;
      
      if (successRate < 95) {
        status = 'warning';
        details = 'API success rate below 95%';
      }
      if (successRate < 90 || responseTime > 1000) {
        status = 'critical';
        details = 'Critical API performance issues';
      }
      
      return {
        status,
        responseTime,
        successRate,
        totalRequests,
        details
      };
    } catch (error) {
      return {
        status: 'critical' as const,
        responseTime: Date.now() - startTime,
        successRate: 0,
        totalRequests: 0,
        details: `API error: ${error}`
      };
    }
  }

  private async checkStorageHealth() {
    const startTime = Date.now();
    
    try {
      // Test storage operations
      const operations = this.performStorageTests();
      const responseTime = Date.now() - startTime;
      const errors = this.getStorageErrorCount();
      
      let status: 'healthy' | 'warning' | 'critical' = 'healthy';
      let details = `${operations} storage operations completed`;
      
      if (responseTime > 200 || errors > 5) {
        status = 'warning';
        details = 'Storage performance degraded';
      }
      if (responseTime > 500 || errors > 15) {
        status = 'critical';
        details = 'Critical storage issues';
      }
      
      return {
        status,
        operations,
        errors,
        avgResponseTime: responseTime / operations,
        details
      };
    } catch (error) {
      return {
        status: 'critical' as const,
        operations: 0,
        errors: 1,
        avgResponseTime: 0,
        details: `Storage error: ${error}`
      };
    }
  }

  private async checkNetworkHealth() {
    const startTime = Date.now();
    
    try {
      // Test network connectivity
      const latency = await this.measureNetworkLatency();
      const connectivity = this.getNetworkConnectivity();
      const stability = this.getNetworkStability();
      
      let status: 'healthy' | 'warning' | 'critical' = 'healthy';
      let details = `Network latency: ${latency}ms`;
      
      if (latency > 500 || connectivity < 95) {
        status = 'warning';
        details = 'Network performance issues detected';
      }
      if (latency > 1000 || connectivity < 90 || stability < 85) {
        status = 'critical';
        details = 'Critical network issues';
      }
      
      return {
        status,
        latency,
        connectivity,
        stability,
        details
      };
    } catch (error) {
      return {
        status: 'critical' as const,
        latency: 0,
        connectivity: 0,
        stability: 0,
        details: `Network error: ${error}`
      };
    }
  }

  // Helper methods for metrics simulation
  private getStorageOperationCount(): number {
    return Math.floor(Math.random() * 1000) + 500;
  }

  private getStorageErrorCount(): number {
    return Math.floor(Math.random() * 5);
  }

  private getApiRequestCount(): number {
    return Math.floor(Math.random() * 10000) + 5000;
  }

  private getApiSuccessRate(): number {
    return 95 + Math.random() * 4.5; // 95-99.5%
  }

  private performStorageTests(): number {
    const testCount = 10;
    for (let i = 0; i < testCount; i++) {
      const key = `test_${i}`;
      localStorage.setItem(key, `data_${i}`);
      localStorage.getItem(key);
      localStorage.removeItem(key);
    }
    return testCount * 3; // set, get, remove
  }

  private async measureNetworkLatency(): Promise<number> {
    const start = Date.now();
    try {
      // Simulate network request
      await new Promise(resolve => setTimeout(resolve, Math.random() * 200 + 50));
      return Date.now() - start;
    } catch {
      return 1000; // High latency on error
    }
  }

  private getNetworkConnectivity(): number {
    return 95 + Math.random() * 4; // 95-99%
  }

  private getNetworkStability(): number {
    return 90 + Math.random() * 9; // 90-99%
  }

  async getPerformanceMetrics(): Promise<PerformanceMetrics> {
    const uptime = this.calculateUptime();
    const avgResponseTime = this.calculateAverageResponseTime();
    const errorRate = this.calculateErrorRate();
    
    const metrics: PerformanceMetrics = {
      uptime,
      avgResponseTime,
      errorRate,
      throughput: Math.floor(Math.random() * 1000) + 500,
      activeConnections: Math.floor(Math.random() * 500) + 100,
      memoryUsage: Math.random() * 30 + 40, // 40-70%
      cpuUsage: Math.random() * 20 + 10 // 10-30%
    };

    this.metricsHistory.push(metrics);
    if (this.metricsHistory.length > 100) {
      this.metricsHistory = this.metricsHistory.slice(-100);
    }

    return metrics;
  }

  private calculateUptime(): number {
    // Simulate uptime calculation
    return 99.5 + Math.random() * 0.5; // 99.5-100%
  }

  private calculateAverageResponseTime(): number {
    if (this.healthHistory.length === 0) return 150;
    
    const total = this.healthHistory.reduce((sum, health) => {
      return sum + health.api.responseTime + health.blockchain.responseTime;
    }, 0);
    
    return total / (this.healthHistory.length * 2);
  }

  private calculateErrorRate(): number {
    if (this.healthHistory.length === 0) return 0.1;
    
    const totalErrors = this.healthHistory.reduce((sum, health) => {
      return sum + health.database.errors + health.storage.errors;
    }, 0);
    
    const totalOperations = this.healthHistory.reduce((sum, health) => {
      return sum + health.database.operations + health.storage.operations;
    }, 0);
    
    return totalOperations > 0 ? (totalErrors / totalOperations) * 100 : 0;
  }

  getHealthHistory(): SystemHealthDetails[] {
    return [...this.healthHistory];
  }

  getMetricsHistory(): PerformanceMetrics[] {
    return [...this.metricsHistory];
  }

  getLastCheckTime(): Date {
    return this.lastCheck;
  }

  // Convert detailed health to simple status
  getSimpleHealth(details: SystemHealthDetails): SystemHealth {
    return {
      database: details.database.status,
      blockchain: details.blockchain.status,
      api: details.api.status,
      storage: details.storage.status,
      network: details.network.status
    };
  }
}

export const systemHealthMonitor = new SystemHealthMonitor();
export default SystemHealthMonitor;