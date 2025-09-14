-- Supply Counter Database Setup for VNTG NFT Platform
-- Run this in your Supabase SQL editor

-- Create collection_supply table
CREATE TABLE IF NOT EXISTS collection_supply (
  id SERIAL PRIMARY KEY,
  collection_id VARCHAR(50) UNIQUE NOT NULL,
  minted_count INTEGER DEFAULT 0,
  total_supply INTEGER NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert initial data for your collections (matching data/collections.ts)
INSERT INTO collection_supply (collection_id, minted_count, total_supply) 
VALUES 
  ('common', 0, 100),
  ('rare', 0, 100),
  ('epic', 0, 100),
  ('legendary', 0, 100)
ON CONFLICT (collection_id) 
DO UPDATE SET 
  total_supply = EXCLUDED.total_supply,
  updated_at = NOW();

-- Enable real-time subscriptions for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE collection_supply;

-- Create function to update timestamp automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$ language 'plpgsql';

-- Create trigger to auto-update timestamp
CREATE TRIGGER update_collection_supply_updated_at 
BEFORE UPDATE ON collection_supply
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create function to increment supply counter
CREATE OR REPLACE FUNCTION increment_collection_supply(
  collection_id VARCHAR,
  increment_amount INTEGER DEFAULT 1
)
RETURNS INTEGER AS $
DECLARE
  new_count INTEGER;
BEGIN
  UPDATE collection_supply 
  SET minted_count = minted_count + increment_amount,
      updated_at = NOW()
  WHERE collection_supply.collection_id = $1;
  
  SELECT minted_count INTO new_count 
  FROM collection_supply 
  WHERE collection_supply.collection_id = $1;
  
  RETURN new_count;
END;
$ LANGUAGE plpgsql;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_collection_supply_collection_id ON collection_supply(collection_id);
CREATE INDEX IF NOT EXISTS idx_collection_supply_updated_at ON collection_supply(updated_at);