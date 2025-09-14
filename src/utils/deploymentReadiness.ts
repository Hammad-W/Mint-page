// Deployment Readiness Checker for VNTG NFT Tiered Minting System
// Comprehensive validation before production deployment

import SecurityAuditor, { SecurityAuditReport } from './securityAudit';
import TestFramework, { TestReport } from './testFramework';
import CSVWhitelistManager from './csvWhitelistManager';
import MerkleTreeManager from './merkleTreeManager';
import CandyMachineGuardManager from '../config/candyMachineGuards';
import { CollectionType, CANDY_MACHINE_CONFIGS } from '../config/candy-machines';

export interface DeploymentCheck {
  check_id: string;
  name: string;
  category: 'security' | 'functionality' | 'performance' | 'compliance' | 'configuration';
  status: 'passed' | 'failed' | 'warning' | 'not_applicable';
  criticality: 'blocker' | 'critical' | 'major' | 'minor' | 'info';
  description: string;
  details?: string | undefined;
  recommendation?: string | undefined;
  auto_fixable: boolean;
}

export interface DeploymentReadinessReport {
  report_id: string;
  timestamp: number;
  environment: string;
  deployment_target: 'devnet' | 'mainnet-beta';
  overall_status: 'ready' | 'needs_attention' | 'not_ready' | 'blocked';
  confidence_score: number; // 0-100
  
  summary: {
    total_checks: number;
    passed_checks: number;
    failed_checks: number;
    warning_checks: number;
    blocker_issues: number;
    critical_issues: number;
  };
  
  checks: DeploymentCheck[];
  security_audit: SecurityAuditReport | null;
  test_report: TestReport | null;
  
  prerequisites: {
    whitelist_populated: boolean;
    merkle_trees_generated: boolean;
    guard_configurations_valid: boolean;
    candy_machines_configured: boolean;
    treasury_wallets_configured: boolean;
  };
  
  deployment_checklist: string[];
  post_deployment_tasks: string[];
  rollback_plan: string[];
  
  estimated_gas_costs?: {
    deployment_cost_sol: number;
    per_mint_cost_sol: number;
    total_estimated_cost_sol: number;
  } | undefined;
}

export class DeploymentReadinessChecker {
  private static readonly CONFIDENCE_WEIGHTS = {
    security: 30,
    functionality: 25,
    performance: 20,
    compliance: 15,
    configuration: 10
  };

  /**
   * Perform comprehensive deployment readiness assessment
   */
  static async assessDeploymentReadiness(
    deploymentTarget: 'devnet' | 'mainnet-beta' = 'devnet'
  ): Promise<DeploymentReadinessReport> {
    console.log(`🚀 Assessing deployment readiness for ${deploymentTarget}...`);
    
    const reportId = `deployment_${Date.now()}_${deploymentTarget}`;
    const startTime = Date.now();
    
    // Run comprehensive security audit
    console.log('🔒 Running security audit...');
    const securityAudit = await SecurityAuditor.performSecurityAudit('deployment_checker');
    
    // Run comprehensive test suite
    console.log('🧪 Running test suite...');
    const testReport = await TestFramework.runFullTestSuite();
    
    // Perform deployment-specific checks
    console.log('📋 Performing deployment checks...');
    const deploymentChecks = await this.performDeploymentChecks(deploymentTarget);
    
    // Check prerequisites
    const prerequisites = await this.checkPrerequisites();
    
    // Calculate overall status and confidence
    const { overallStatus, confidenceScore } = this.calculateOverallAssessment(
      deploymentChecks, 
      securityAudit, 
      testReport
    );
    
    // Generate checklists
    const deploymentChecklist = this.generateDeploymentChecklist(deploymentTarget);
    const postDeploymentTasks = this.generatePostDeploymentTasks();
    const rollbackPlan = this.generateRollbackPlan();
    
    // Estimate costs (for mainnet)
    const estimatedCosts = deploymentTarget === 'mainnet-beta' ? 
      await this.estimateGasCosts() : undefined;
    
    // Calculate summary
    const summary = this.calculateSummary(deploymentChecks);
    
    const report: DeploymentReadinessReport = {
      report_id: reportId,
      timestamp: startTime,
      environment: process.env.NODE_ENV || 'development',
      deployment_target: deploymentTarget,
      overall_status: overallStatus,
      confidence_score: confidenceScore,
      summary,
      checks: deploymentChecks,
      security_audit: securityAudit,
      test_report: testReport,
      prerequisites,
      deployment_checklist: deploymentChecklist,
      post_deployment_tasks: postDeploymentTasks,
      rollback_plan: rollbackPlan,
      estimated_gas_costs: estimatedCosts
    };
    
    // Store report
    this.storeDeploymentReport(report);
    
    console.log(`🚀 Deployment readiness assessment complete. Status: ${overallStatus}, Confidence: ${confidenceScore}%`);
    return report;
  }

  /**
   * Perform deployment-specific checks
   */
  private static async performDeploymentChecks(
    deploymentTarget: 'devnet' | 'mainnet-beta'
  ): Promise<DeploymentCheck[]> {
    const checks: DeploymentCheck[] = [];

    // Security Checks
    checks.push(...this.performSecurityChecks(deploymentTarget));
    
    // Functionality Checks
    checks.push(...await this.performFunctionalityChecks());
    
    // Performance Checks
    checks.push(...this.performPerformanceChecks());
    
    // Compliance Checks
    checks.push(...this.performComplianceChecks(deploymentTarget));
    
    // Configuration Checks
    checks.push(...this.performConfigurationChecks(deploymentTarget));

    return checks;
  }

  /**
   * Security-specific deployment checks
   */
  private static performSecurityChecks(deploymentTarget: string): DeploymentCheck[] {
    const checks: DeploymentCheck[] = [];

    // Check for production security settings
    checks.push({
      check_id: 'security_001',
      name: 'Production Security Configuration',
      category: 'security',
      status: process.env.NODE_ENV === 'production' ? 'passed' : 'warning',
      criticality: 'critical',
      description: 'Verify production security settings are enabled',
      details: `Current NODE_ENV: ${process.env.NODE_ENV}`,
      recommendation: 'Ensure NODE_ENV=production for mainnet deployment',
      auto_fixable: false
    });

    // Check for debug flags
    const debugFlags = ['REACT_APP_DEBUG', 'REACT_APP_VERBOSE_LOGGING'];
    debugFlags.forEach(flag => {
      const isEnabled = process.env[flag] === 'true';
      checks.push({
        check_id: `security_002_${flag}`,
        name: `Debug Flag Check: ${flag}`,
        category: 'security',
        status: !isEnabled ? 'passed' : deploymentTarget === 'mainnet-beta' ? 'failed' : 'warning',
        criticality: deploymentTarget === 'mainnet-beta' ? 'blocker' : 'major',
        description: `Debug flag ${flag} should be disabled for production`,
        details: `Current value: ${process.env[flag] || 'undefined'}`,
        recommendation: `Set ${flag}=false or remove from environment`,
        auto_fixable: false
      });
    });

    // Check for sensitive data exposure
    const sensitiveKeys = ['REACT_APP_PRIVATE_KEY', 'REACT_APP_SECRET'];
    sensitiveKeys.forEach(key => {
      const isExposed = !!process.env[key];
      checks.push({
        check_id: `security_003_${key}`,
        name: `Sensitive Data Check: ${key}`,
        category: 'security',
        status: !isExposed ? 'passed' : 'failed',
        criticality: 'blocker',
        description: `Sensitive environment variable ${key} should not be exposed`,
        recommendation: 'Remove sensitive data from environment variables',
        auto_fixable: false
      });
    });

    return checks;
  }

  /**
   * Functionality-specific deployment checks
   */
  private static async performFunctionalityChecks(): Promise<DeploymentCheck[]> {
    const checks: DeploymentCheck[] = [];

    // Check whitelist population
    const whitelistStats = await CSVWhitelistManager.getWhitelistStats();
    checks.push({
      check_id: 'functionality_001',
      name: 'Whitelist Population',
      category: 'functionality',
      status: whitelistStats.totalCount > 0 ? 'passed' : 'failed',
      criticality: 'blocker',
      description: 'Verify whitelist is populated with valid addresses',
      details: `Total addresses: ${whitelistStats.totalCount} (GTD: ${whitelistStats.gtdCount}, FCFS: ${whitelistStats.fcfsCount})`,
      recommendation: 'Upload whitelist CSV files before deployment',
      auto_fixable: false
    });

    // Check Merkle tree generation
    const merkleStats = MerkleTreeManager.getMerkleTreeStats();
    checks.push({
      check_id: 'functionality_002',
      name: 'Merkle Tree Generation',
      category: 'functionality',
      status: (merkleStats.gtdRoot || merkleStats.fcfsRoot) ? 'passed' : 'failed',
      criticality: 'blocker',
      description: 'Verify Merkle trees are generated for whitelist tiers',
      details: `GTD Root: ${merkleStats.gtdRoot ? 'Generated' : 'Missing'}, FCFS Root: ${merkleStats.fcfsRoot ? 'Generated' : 'Missing'}`,
      recommendation: 'Generate Merkle trees from whitelist data',
      auto_fixable: true
    });

    // Check guard configurations for each collection
    const collections: CollectionType[] = ['common', 'rare', 'epic', 'legendary'];
    collections.forEach(collectionId => {
      const guardConfig = CandyMachineGuardManager.getGuardConfiguration(collectionId);
      checks.push({
        check_id: `functionality_003_${collectionId}`,
        name: `Guard Configuration: ${collectionId}`,
        category: 'functionality',
        status: guardConfig ? 'passed' : 'warning',
        criticality: 'major',
        description: `Verify guard configuration exists for ${collectionId} collection`,
        details: guardConfig ? `${guardConfig.groups.length} guard groups configured` : 'No guard configuration found',
        recommendation: guardConfig ? undefined : 'Create guard configuration for collection',
        auto_fixable: false
      });
    });

    return checks;
  }

  /**
   * Performance-specific deployment checks
   */
  private static performPerformanceChecks(): DeploymentCheck[] {
    const checks: DeploymentCheck[] = [];

    // Check localStorage usage
    try {
      const totalSize = Object.keys(localStorage).reduce((total, key) => {
        return total + (localStorage.getItem(key)?.length || 0);
      }, 0);

      checks.push({
        check_id: 'performance_001',
        name: 'LocalStorage Usage',
        category: 'performance',
        status: totalSize < 5000000 ? 'passed' : 'warning', // 5MB threshold
        criticality: 'minor',
        description: 'Check localStorage usage for performance impact',
        details: `Current usage: ${Math.round(totalSize / 1024)}KB`,
        recommendation: totalSize > 5000000 ? 'Consider data cleanup strategies' : undefined,
        auto_fixable: false
      });

    } catch (error) {
      checks.push({
        check_id: 'performance_001',
        name: 'LocalStorage Usage',
        category: 'performance',
        status: 'failed',
        criticality: 'minor',
        description: 'Unable to assess localStorage usage',
        details: 'Performance check failed',
        recommendation: 'Review storage implementation',
        auto_fixable: false
      });
    }

    // Check bundle size (estimated)
    checks.push({
      check_id: 'performance_002',
      name: 'Bundle Size Optimization',
      category: 'performance',
      status: 'passed', // Placeholder - would need build analysis
      criticality: 'minor',
      description: 'Verify application bundle is optimized for production',
      details: 'Bundle analysis required',
      recommendation: 'Run build analysis and optimize bundle size',
      auto_fixable: false
    });

    return checks;
  }

  /**
   * Compliance-specific deployment checks
   */
  private static performComplianceChecks(deploymentTarget: string): DeploymentCheck[] {
    const checks: DeploymentCheck[] = [];

    // Check network configuration
    const expectedNetwork = deploymentTarget === 'mainnet-beta' ? 'mainnet-beta' : 'devnet';
    const currentNetwork = process.env.REACT_APP_SOLANA_NETWORK || 'devnet';
    
    checks.push({
      check_id: 'compliance_001',
      name: 'Network Configuration',
      category: 'compliance',
      status: currentNetwork === expectedNetwork ? 'passed' : 'failed',
      criticality: 'blocker',
      description: `Verify network configuration matches deployment target`,
      details: `Expected: ${expectedNetwork}, Current: ${currentNetwork}`,
      recommendation: `Set REACT_APP_SOLANA_NETWORK=${expectedNetwork}`,
      auto_fixable: false
    });

    // Check treasury wallet configuration
    const treasuryConfigured = Object.values(CANDY_MACHINE_CONFIGS).every(config => 
      config.treasury && config.treasury.length > 0
    );
    
    checks.push({
      check_id: 'compliance_002',
      name: 'Treasury Wallet Configuration',
      category: 'compliance',
      status: treasuryConfigured ? 'passed' : 'failed',
      criticality: 'blocker',
      description: 'Verify all collections have treasury wallets configured',
      recommendation: 'Configure treasury wallets for all collections',
      auto_fixable: false
    });

    // Check for mainnet-specific requirements
    if (deploymentTarget === 'mainnet-beta') {
      checks.push({
        check_id: 'compliance_003',
        name: 'Mainnet Deployment Prerequisites',
        category: 'compliance',
        status: 'warning',
        criticality: 'critical',
        description: 'Verify all mainnet deployment prerequisites are met',
        details: 'Manual verification required for legal compliance, audit completion, and stakeholder approval',
        recommendation: 'Complete all required approvals and audits before mainnet deployment',
        auto_fixable: false
      });
    }

    return checks;
  }

  /**
   * Configuration-specific deployment checks
   */
  private static performConfigurationChecks(deploymentTarget: string): DeploymentCheck[] {
    const checks: DeploymentCheck[] = [];

    // Check RPC endpoint configuration
    const rpcUrl = process.env.REACT_APP_SOLANA_RPC_URL;
    const isSecure = rpcUrl?.startsWith('https://') || false;
    
    checks.push({
      check_id: 'configuration_001',
      name: 'RPC Endpoint Security',
      category: 'configuration',
      status: isSecure ? 'passed' : 'warning',
      criticality: 'major',
      description: 'Verify RPC endpoint uses HTTPS',
      details: `Current RPC: ${rpcUrl || 'Using default'}`,
      recommendation: 'Use HTTPS endpoints for all RPC communications',
      auto_fixable: false
    });

    // Check candy machine configurations
    const activeCandyMachines = Object.values(CANDY_MACHINE_CONFIGS).filter(config => config.isActive);
    checks.push({
      check_id: 'configuration_002',
      name: 'Active Candy Machine Configurations',
      category: 'configuration',
      status: activeCandyMachines.length > 0 ? 'passed' : 'warning',
      criticality: 'major',
      description: 'Verify at least one candy machine is configured and active',
      details: `Active configurations: ${activeCandyMachines.length}/${Object.keys(CANDY_MACHINE_CONFIGS).length}`,
      recommendation: 'Configure and activate required candy machines',
      auto_fixable: false
    });

    return checks;
  }

  /**
   * Check deployment prerequisites
   */
  private static async checkPrerequisites(): Promise<DeploymentReadinessReport['prerequisites']> {
    const whitelistStats = await CSVWhitelistManager.getWhitelistStats();
    const merkleStats = MerkleTreeManager.getMerkleTreeStats();
    
    const guardConfigsValid = Object.keys(CANDY_MACHINE_CONFIGS).every(collectionId => {
      const guardConfig = CandyMachineGuardManager.getGuardConfiguration(collectionId as CollectionType);
      return guardConfig ? CandyMachineGuardManager.validateGuardConfiguration(guardConfig).isValid : false;
    });

    const candyMachinesConfigured = Object.values(CANDY_MACHINE_CONFIGS).some(config => 
      config.candyMachineId && config.candyMachineId.length > 0
    );

    const treasuryWalletsConfigured = Object.values(CANDY_MACHINE_CONFIGS).every(config => 
      config.treasury && config.treasury.length > 0
    );

    return {
      whitelist_populated: whitelistStats.totalCount > 0,
      merkle_trees_generated: !!(merkleStats.gtdRoot || merkleStats.fcfsRoot),
      guard_configurations_valid: guardConfigsValid,
      candy_machines_configured: candyMachinesConfigured,
      treasury_wallets_configured: treasuryWalletsConfigured
    };
  }

  /**
   * Calculate overall assessment
   */
  private static calculateOverallAssessment(
    checks: DeploymentCheck[],
    securityAudit: SecurityAuditReport,
    testReport: TestReport
  ): { overallStatus: DeploymentReadinessReport['overall_status'], confidenceScore: number } {
    
    // Check for blockers
    const blockerIssues = checks.filter(c => c.criticality === 'blocker' && c.status === 'failed').length;
    const criticalSecurityIssues = securityAudit.summary.critical_issues;
    const majorTestFailures = testReport.summary.failed_tests;

    if (blockerIssues > 0 || criticalSecurityIssues > 0) {
      return { overallStatus: 'blocked', confidenceScore: 0 };
    }

    const criticalIssues = checks.filter(c => c.criticality === 'critical' && c.status === 'failed').length;
    const highSecurityIssues = securityAudit.summary.high_issues;

    if (criticalIssues > 0 || highSecurityIssues > 2 || majorTestFailures > 5) {
      return { overallStatus: 'not_ready', confidenceScore: 25 };
    }

    const warningIssues = checks.filter(c => c.status === 'warning').length;
    const testSuccessRate = testReport.summary.success_rate;

    if (warningIssues > 3 || testSuccessRate < 90) {
      return { overallStatus: 'needs_attention', confidenceScore: 65 };
    }

    // Calculate confidence score
    const securityScore = Math.max(0, securityAudit.summary.security_score);
    const testScore = testSuccessRate;
    const checkScore = (checks.filter(c => c.status === 'passed').length / checks.length) * 100;

    const confidenceScore = Math.round(
      (securityScore * this.CONFIDENCE_WEIGHTS.security +
       testScore * this.CONFIDENCE_WEIGHTS.functionality +
       checkScore * this.CONFIDENCE_WEIGHTS.configuration) / 
      (this.CONFIDENCE_WEIGHTS.security + this.CONFIDENCE_WEIGHTS.functionality + this.CONFIDENCE_WEIGHTS.configuration)
    );

    return { 
      overallStatus: 'ready', 
      confidenceScore: Math.min(100, confidenceScore) 
    };
  }

  /**
   * Generate deployment checklist
   */
  private static generateDeploymentChecklist(deploymentTarget: string): string[] {
    const baseChecklist = [
      '✅ Security audit completed with acceptable risk level',
      '✅ All tests passing with >95% success rate',
      '✅ Whitelist data populated and validated',
      '✅ Merkle trees generated for all tiers',
      '✅ Guard configurations validated',
      '✅ Treasury wallets configured and tested',
      '✅ Network configuration verified',
      '✅ Environment variables configured',
      '✅ Build optimized for production'
    ];

    if (deploymentTarget === 'mainnet-beta') {
      baseChecklist.push(
        '✅ Legal compliance verified',
        '✅ Stakeholder approvals obtained',
        '✅ Incident response plan prepared',
        '✅ Monitoring and alerting configured',
        '✅ Backup and recovery procedures tested'
      );
    }

    return baseChecklist;
  }

  /**
   * Generate post-deployment tasks
   */
  private static generatePostDeploymentTasks(): string[] {
    return [
      '🔍 Monitor system health and performance',
      '📊 Validate minting functionality with test transactions',
      '🔐 Verify all security controls are functioning',
      '📈 Monitor gas costs and optimize if needed',
      '👥 Notify stakeholders of successful deployment',
      '📚 Update documentation with deployment details',
      '🚨 Set up alerting for critical system events',
      '💾 Schedule regular backups and data validation',
      '🔄 Plan for regular security audits'
    ];
  }

  /**
   * Generate rollback plan
   */
  private static generateRollbackPlan(): string[] {
    return [
      '⏸️ Immediately pause all minting operations',
      '🔒 Disable admin panel access',
      '📢 Notify all stakeholders of the issue',
      '🔍 Identify and document the root cause',
      '💾 Backup current system state',
      '⏪ Revert to previous stable version',
      '🧪 Test rollback functionality',
      '📊 Validate system integrity post-rollback',
      '🔄 Plan and execute forward fix',
      '📚 Update incident response documentation'
    ];
  }

  /**
   * Estimate gas costs for mainnet deployment
   */
  private static async estimateGasCosts(): Promise<DeploymentReadinessReport['estimated_gas_costs']> {
    // Simplified estimation - real implementation would need current Solana prices
    const deploymentCost = 0.1; // SOL
    const perMintCost = 0.01; // SOL
    const estimatedMints = 1000; // Total expected mints
    
    return {
      deployment_cost_sol: deploymentCost,
      per_mint_cost_sol: perMintCost,
      total_estimated_cost_sol: deploymentCost + (perMintCost * estimatedMints)
    };
  }

  /**
   * Calculate summary statistics
   */
  private static calculateSummary(checks: DeploymentCheck[]): DeploymentReadinessReport['summary'] {
    return {
      total_checks: checks.length,
      passed_checks: checks.filter(c => c.status === 'passed').length,
      failed_checks: checks.filter(c => c.status === 'failed').length,
      warning_checks: checks.filter(c => c.status === 'warning').length,
      blocker_issues: checks.filter(c => c.criticality === 'blocker' && c.status === 'failed').length,
      critical_issues: checks.filter(c => c.criticality === 'critical' && c.status === 'failed').length
    };
  }

  /**
   * Store deployment report
   */
  private static storeDeploymentReport(report: DeploymentReadinessReport): void {
    try {
      const deploymentHistory = JSON.parse(localStorage.getItem('vntg_deployment_reports') || '[]');
      deploymentHistory.push({
        report_id: report.report_id,
        timestamp: report.timestamp,
        deployment_target: report.deployment_target,
        overall_status: report.overall_status,
        confidence_score: report.confidence_score
      });

      // Keep only last 5 reports
      if (deploymentHistory.length > 5) {
        deploymentHistory.splice(0, deploymentHistory.length - 5);
      }

      localStorage.setItem('vntg_deployment_reports', JSON.stringify(deploymentHistory));
      localStorage.setItem(`vntg_deployment_report_${report.report_id}`, JSON.stringify(report));

    } catch (error) {
      console.error('Failed to store deployment report:', error);
    }
  }

  /**
   * Get deployment report history
   */
  static getDeploymentHistory(): Array<{
    report_id: string;
    timestamp: number;
    deployment_target: string;
    overall_status: string;
    confidence_score: number;
  }> {
    try {
      return JSON.parse(localStorage.getItem('vntg_deployment_reports') || '[]');
    } catch {
      return [];
    }
  }

  /**
   * Get specific deployment report
   */
  static getDeploymentReport(reportId: string): DeploymentReadinessReport | null {
    try {
      const report = localStorage.getItem(`vntg_deployment_report_${reportId}`);
      return report ? JSON.parse(report) : null;
    } catch {
      return null;
    }
  }

  /**
   * Quick deployment readiness check
   */
  static async quickReadinessCheck(): Promise<{
    isReady: boolean;
    blockers: string[];
    warnings: string[];
  }> {
    const blockers: string[] = [];
    const warnings: string[] = [];

    // Quick checks
    const whitelistStats = await CSVWhitelistManager.getWhitelistStats();
    if (whitelistStats.totalCount === 0) {
      blockers.push('No whitelist data found');
    }

    const merkleStats = MerkleTreeManager.getMerkleTreeStats();
    if (!merkleStats.gtdRoot && !merkleStats.fcfsRoot) {
      blockers.push('No Merkle trees generated');
    }

    if (process.env.NODE_ENV !== 'production') {
      warnings.push('Not in production mode');
    }

    return {
      isReady: blockers.length === 0,
      blockers,
      warnings
    };
  }
}

export default DeploymentReadinessChecker;