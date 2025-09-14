-- Simple database setup for phase management
-- Run this in your Supabase SQL editor

-- Create collection_config table
CREATE TABLE IF NOT EXISTS collection_config (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  collection_name text NOT NULL UNIQUE,
  current_phase text NOT NULL DEFAULT 'PUBLIC',
  phase_start_time timestamptz DEFAULT now(),
  cycle_start_time timestamptz DEFAULT now(),
  auto_advance boolean DEFAULT true,
  base_price_sol numeric(10,4) NOT NULL DEFAULT 1.0,
  whitelist_price_sol numeric(10,4) NOT NULL DEFAULT 0.9,
  paused boolean DEFAULT false,
  max_supply integer DEFAULT 100,
  minted_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_collection_config_name ON collection_config(collection_name);
CREATE INDEX IF NOT EXISTS idx_collection_config_phase ON collection_config(current_phase);

-- Enable Row Level Security (RLS)
ALTER TABLE collection_config ENABLE ROW LEVEL SECURITY;

-- Create policies for authenticated users
CREATE POLICY "Allow read access for authenticated users" ON collection_config
  FOR SELECT TO authenticated USING (true);
  
CREATE POLICY "Allow update access for authenticated users" ON collection_config
  FOR UPDATE TO authenticated USING (true);

-- Insert initial collection data
INSERT INTO collection_config (
  collection_name, current_phase, base_price_sol, whitelist_price_sol, max_supply
) VALUES 
  ('common', 'PUBLIC', 0.66, 0.594, 100),
  ('rare', 'PUBLIC', 1.0, 0.9, 100), 
  ('epic', 'PUBLIC', 1.79, 1.611, 100),
  ('legendary', 'PUBLIC', 3.0, 2.7, 100)
ON CONFLICT (collection_name) DO NOTHING;