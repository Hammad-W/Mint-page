// frontend/src/types/index.ts

import { PublicKey } from '@solana/web3.js';

// NFT and Collection Types
export interface NFTMetadata {
  name: string;
  symbol: string;
  description: string;
  image: string;
  totalSupply: number;
  mintedSupply: number;
  attributes?: NFTAttribute[];
}

export interface NFTAttribute {
  trait_type: string;
  value: string | number;
}

export interface NFTItem {
  id: string;
  name: string;
  description: string;
  image: string;
  mintAddress: PublicKey;
  tokenAccount?: PublicKey;
  metadata: NFTMetadata;
  attributes: NFTAttribute[];
  mintTime: Date;
  transactionHash: string;
}

// Minting Tier Types
export type TierType = 'gtd' | 'fcfs' | 'public';

export interface MintTier {
  id: TierType;
  name: string;
  price: number; // in SOL
  startTime: Date | null;
  endTime: Date | null;
  maxWallet: number;
  isActive: boolean;
  supply?: number; // optional tier-specific supply limit
  description?: string;
}

// User and Wallet Types
export interface UserProfile {
  walletAddress: PublicKey;
  mintedNFTs: NFTItem[];
  whitelistTier: TierType | null;
  totalSpent: number;
  mintHistory: MintTransaction[];
}

export interface MintTransaction {
  id: string;
  walletAddress: PublicKey;
  tier: TierType;
  quantity: number;
  totalCost: number;
  transactionHash: string;
  timestamp: Date;
  status: 'pending' | 'success' | 'failed';
  nftIds?: string[];
}

// Whitelist Types
export interface WhitelistEntry {
  walletAddress: string;
  tier: TierType;
  maxMints: number;
  email?: string;
  discordUsername?: string;
}

export interface WhitelistUpload {
  file: File;
  entries: WhitelistEntry[];
  validEntries: number;
  invalidEntries: number;
  errors: WhitelistError[];
}

export interface WhitelistError {
  row: number;
  field: string;
  value: string;
  error: string;
}

// Smart Contract Types
export interface CandyMachineConfig {
  address: PublicKey;
  authority: PublicKey;
  collectionMint: PublicKey;
  totalSupply: number;
  mintedSupply: number;
  price: number;
  isLive: boolean;
  endTime?: Date;
  whitelistMintSettings?: WhitelistMintSettings;
  hiddenSettings?: HiddenSettings;
}

export interface WhitelistMintSettings {
  mode: 'burnEveryTime' | 'neverBurn';
  mint: PublicKey;
  presale: boolean;
  discountPrice?: number;
}

export interface HiddenSettings {
  name: string;
  uri: string;
  hash: number[];
}

// Admin and Monitoring Types
export interface AdminStats {
  totalMinted: number;
  totalRevenue: number;
  uniqueWallets: number;
  avgMintPerWallet: number;
  currentTier: TierType | null;
  isPaused: boolean;
  errorRate: number;
}

export interface MintMonitorEntry {
  id: string;
  timestamp: Date;
  walletAddress: string;
  tier: TierType;
  quantity: number;
  transactionHash: string;
  status: 'pending' | 'success' | 'failed';
  errorMessage?: string;
  gasUsed?: number;
}

export interface AdminSettings {
  emergencyPause: boolean;
  maxMintPerTx: number;
  requireWhitelist: boolean;
  enablePublicMint: boolean;
  botProtection: boolean;
  rateLimitSettings: RateLimitSettings;
}

export interface RateLimitSettings {
  enabled: boolean;
  maxRequestsPerMinute: number;
  cooldownPeriod: number; // in seconds
}

// Toast Notification Types
export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  duration?: number;
  action?: ToastAction;
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// Blockchain Transaction Types
export interface TransactionStatus {
  signature: string;
  status: 'pending' | 'confirmed' | 'finalized' | 'failed';
  confirmations: number;
  slot?: number;
  blockTime?: number;
  fee?: number;
  error?: string;
}

export interface MintInstructions {
  candyMachine: PublicKey;
  payer: PublicKey;
  wallet: PublicKey;
  metadata: PublicKey;
  mint: PublicKey;
  mintAuthority: PublicKey;
  updateAuthority: PublicKey;
  masterEdition: PublicKey;
  tokenMetadataProgram: PublicKey;
  tokenProgram: PublicKey;
  systemProgram: PublicKey;
  rent: PublicKey;
  clock: PublicKey;
  instructionSysvarAccount: PublicKey;
}

// Metadata and IPFS Types
export interface MetadataFile {
  name: string;
  description: string;
  image: string;
  animation_url?: string;
  external_url?: string;
  attributes: NFTAttribute[];
  properties: {
    files: FileProperty[];
    category: 'image' | 'video' | 'audio';
    creators: Creator[];
  };
}

export interface FileProperty {
  uri: string;
  type: string;
}

export interface Creator {
  address: string;
  share: number;
  verified?: boolean;
}

export interface UploadResult {
  uri: string;
  metadata: MetadataFile;
  success: boolean;
  error?: string;
}

// Marketplace Integration Types
export interface MarketplaceConfig {
  name: 'Magic Eden' | 'Tensor' | 'Solanart' | 'OpenSea';
  enabled: boolean;
  collectionSlug?: string;
  apiKey?: string;
  royaltyFee: number; // percentage
  listingFee: number; // percentage
}

export interface CollectionStats {
  floorPrice: number;
  totalVolume: number;
  owners: number;
  listedCount: number;
  avgPrice24h: number;
  change24h: number;
}

// Form and Validation Types
export interface FormField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'email' | 'url' | 'datetime-local' | 'file' | 'textarea';
  required: boolean;
  validation?: ValidationRule[];
  placeholder?: string;
  helpText?: string;
}

export interface ValidationRule {
  type: 'required' | 'min' | 'max' | 'pattern' | 'custom';
  value?: any;
  message: string;
  validator?: (value: any) => boolean;
}

export interface FormErrors {
  [fieldName: string]: string[];
}

// Phase Information for usePhaseData hook
export interface PhaseInfo {
  currentPhase: string;
  canMint: boolean;
  currentPrice: number;
  remainingMints: number;
  loading: boolean;
  error?: string;
}

// Configuration Types
export interface AppConfig {
  network: 'devnet' | 'mainnet-beta';
  rpcUrl: string;
  candyMachineId?: string;
  collectionMint?: string;
  adminWallets: string[];
  features: FeatureFlags;
  ui: UIConfig;
}

export interface FeatureFlags {
  enableWhitelist: boolean;
  enableTieredMinting: boolean;
  enableAdminPanel: boolean;
  enableRealTimeUpdates: boolean;
  enableAnalytics: boolean;
  enableBotProtection: boolean;
}

export interface UIConfig {
  theme: 'dark' | 'light';
  primaryColor: string;
  secondaryColor: string;
  showSupplyCount: boolean;
  showPriceInUSD: boolean;
  enableCountdown: boolean;
  enableProgressBar: boolean;
}

// Event Types for Real-time Updates
export type AppEvent = 
  | { type: 'MINT_STARTED'; payload: { walletAddress: string; tier: TierType } }
  | { type: 'MINT_SUCCESS'; payload: MintTransaction }
  | { type: 'MINT_FAILED'; payload: { walletAddress: string; error: string } }
  | { type: 'SUPPLY_UPDATED'; payload: { newSupply: number } }
  | { type: 'TIER_ACTIVATED'; payload: { tier: TierType } }
  | { type: 'EMERGENCY_PAUSE'; payload: { reason: string } }
  | { type: 'WHITELIST_UPDATED'; payload: { entries: number } };

// Utility Types
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
export type RequireAtLeastOne<T, Keys extends keyof T = keyof T> = 
  Pick<T, Exclude<keyof T, Keys>> & 
  { [K in Keys]-?: Required<Pick<T, K>> & Partial<Pick<T, Exclude<Keys, K>>> }[Keys];

// Export default combined type for easy importing
export interface AppTypes {
  NFTMetadata: NFTMetadata;
  NFTItem: NFTItem;
  MintTier: MintTier;
  UserProfile: UserProfile;
  MintTransaction: MintTransaction;
  WhitelistEntry: WhitelistEntry;
  Toast: Toast;
  AdminStats: AdminStats;
  AppConfig: AppConfig;
}