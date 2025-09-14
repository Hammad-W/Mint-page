-- Whitelist Table for storing whitelist entries (replaces localStorage)
CREATE TABLE IF NOT EXISTS whitelist (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  address VARCHAR NOT NULL,
  tier VARCHAR CHECK (tier IN ('gtd', 'fcfs', 'public')),
  collection VARCHAR CHECK (collection IN ('common', 'rare', 'epic', 'legendary')),
  max_mints INTEGER DEFAULT 5,
  added_at TIMESTAMP DEFAULT NOW(),
  added_by VARCHAR DEFAULT 'system',
  is_valid BOOLEAN DEFAULT true,
  notes TEXT,
  -- Enhanced features
  email VARCHAR,
  discord_id VARCHAR,
  twitter_handle VARCHAR,
  referral_code VARCHAR,
  referred_by VARCHAR,
  minted_count INTEGER DEFAULT 0,
  last_mint_at TIMESTAMP,
  total_spent DECIMAL DEFAULT 0,
  vip_status VARCHAR CHECK (vip_status IN ('none', 'bronze', 'silver', 'gold', 'diamond')) DEFAULT 'none',
  tags TEXT[] DEFAULT '{}',
  is_blacklisted BOOLEAN DEFAULT false,
  blacklist_reason TEXT,
  priority INTEGER DEFAULT 1
);

-- Collection Status Table for storing collection states (replaces localStorage)
CREATE TABLE IF NOT EXISTS collection_status (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  collection_id VARCHAR NOT NULL,
  current_phase VARCHAR CHECK (current_phase IN ('gtd', 'fcfs', 'public')),
  is_active BOOLEAN DEFAULT true,
  minting_enabled BOOLEAN DEFAULT true,
  pause_reason TEXT,
  updated_at TIMESTAMP DEFAULT NOW()
);

-- User Mint Tracking Table for storing user mints (replaces localStorage mint counters)
CREATE TABLE IF NOT EXISTS user_mints (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_address VARCHAR NOT NULL,
  collection_id VARCHAR NOT NULL,
  minted_count INTEGER DEFAULT 0,
  last_mint_signature VARCHAR,
  last_mint_time TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(wallet_address, collection_id)
);

-- Global Settings Table for storing global states (replaces localStorage global settings)
CREATE TABLE IF NOT EXISTS global_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  key VARCHAR NOT NULL UNIQUE,
  value TEXT,
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_whitelist_address ON whitelist(address);
CREATE INDEX IF NOT EXISTS idx_whitelist_collection_tier ON whitelist(collection, tier);
CREATE INDEX IF NOT EXISTS idx_whitelist_valid ON whitelist(is_valid, is_blacklisted);
CREATE INDEX IF NOT EXISTS idx_collection_status_collection ON collection_status(collection_id);
CREATE INDEX IF NOT EXISTS idx_user_mints_wallet_collection ON user_mints(wallet_address, collection_id);
CREATE INDEX IF NOT EXISTS idx_global_settings_key ON global_settings(key);

-- Insert default testing wallets
INSERT INTO whitelist (address, tier, collection, max_mints, added_by, is_valid, notes, vip_status, tags, priority) VALUES 
  ('BJ8otVq3HZvYbMhMsSZUt5xmL5R8MTiG9sTLNGRnbBAv', 'gtd', 'common', 10, 'system', true, 'Testing wallet - auto-generated', 'diamond', '{"testing", "admin"}', 100),
  ('BJ8otVq3HZvYbMhMsSZUt5xmL5R8MTiG9sTLNGRnbBAv', 'fcfs', 'common', 10, 'system', true, 'Testing wallet - auto-generated', 'diamond', '{"testing", "admin"}', 100),
  ('BJ8otVq3HZvYbMhMsSZUt5xmL5R8MTiG9sTLNGRnbBAv', 'public', 'common', 10, 'system', true, 'Testing wallet - auto-generated', 'diamond', '{"testing", "admin"}', 100),
  ('CN3ZMVy2jDBTX1LNnVxEuZAtxDXKL9LHgZk3QXRMQXqX', 'gtd', 'rare', 10, 'system', true, 'Testing wallet - auto-generated', 'diamond', '{"testing", "admin"}', 100),
  ('CN3ZMVy2jDBTX1LNnVxEuZAtxDXKL9LHgZk3QXRMQXqX', 'fcfs', 'rare', 10, 'system', true, 'Testing wallet - auto-generated', 'diamond', '{"testing", "admin"}', 100),
  ('CN3ZMVy2jDBTX1LNnVxEuZAtxDXKL9LHgZk3QXRMQXqX', 'public', 'rare', 10, 'system', true, 'Testing wallet - auto-generated', 'diamond', '{"testing", "admin"}', 100),
  ('FHX9LkdiVAvtewsWozXpXGANToVFo7ya7YG6E43kCUxL', 'gtd', 'epic', 10, 'system', true, 'Testing wallet - auto-generated', 'diamond', '{"testing", "admin"}', 100),
  ('FHX9LkdiVAvtewsWozXpXGANToVFo7ya7YG6E43kCUxL', 'fcfs', 'epic', 10, 'system', true, 'Testing wallet - auto-generated', 'diamond', '{"testing", "admin"}', 100),
  ('FHX9LkdiVAvtewsWozXpXGANToVFo7ya7YG6E43kCUxL', 'public', 'epic', 10, 'system', true, 'Testing wallet - auto-generated', 'diamond', '{"testing", "admin"}', 100)
ON CONFLICT DO NOTHING;

-- Insert default collection status
INSERT INTO collection_status (collection_id, current_phase, is_active, minting_enabled) VALUES 
  ('common', 'public', true, true),
  ('rare', 'public', true, true),
  ('epic', 'public', true, true),
  ('legendary', 'public', true, true)
ON CONFLICT DO NOTHING;

-- Security Events Table for storing security audit trail (replaces localStorage security events)
CREATE TABLE IF NOT EXISTS security_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id VARCHAR NOT NULL,
  timestamp TIMESTAMP NOT NULL,
  wallet VARCHAR NOT NULL,
  type VARCHAR NOT NULL,
  severity VARCHAR CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  details JSONB DEFAULT '{}',
  resolved BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Create index for security events
CREATE INDEX IF NOT EXISTS idx_security_events_wallet ON security_events(wallet);
CREATE INDEX IF NOT EXISTS idx_security_events_type ON security_events(type);
CREATE INDEX IF NOT EXISTS idx_security_events_timestamp ON security_events(timestamp);

-- Insert default global settings
INSERT INTO global_settings (key, value) VALUES 
  ('vntg_emergency_paused', 'false'),
  ('vntg_emergency_reason', '')
ON CONFLICT (key) DO NOTHING;