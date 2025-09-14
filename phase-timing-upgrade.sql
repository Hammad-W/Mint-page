-- Phase Timing System Upgrade - Production Ready
-- Run this in your Supabase SQL editor to add phase timing

-- Add missing phase duration columns to collection_config (you already have phase_start_time, cycle_start_time, auto_advance)
ALTER TABLE collection_config ADD COLUMN IF NOT EXISTS gtd_duration_hours integer DEFAULT 48; -- 2 days
ALTER TABLE collection_config ADD COLUMN IF NOT EXISTS fcfs_duration_hours integer DEFAULT 48; -- 2 days  
ALTER TABLE collection_config ADD COLUMN IF NOT EXISTS public_duration_hours integer DEFAULT NULL; -- Unlimited until manual pause
ALTER TABLE collection_config ADD COLUMN IF NOT EXISTS phase_end_time timestamptz DEFAULT NULL;
ALTER TABLE collection_config ADD COLUMN IF NOT EXISTS next_phase text DEFAULT NULL;

-- Create phase_logs table for tracking phase changes
CREATE TABLE IF NOT EXISTS phase_logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  collection_name text NOT NULL REFERENCES collection_config(collection_name),
  from_phase text,
  to_phase text NOT NULL,
  changed_at timestamptz DEFAULT now(),
  changed_by text DEFAULT 'system',
  reason text DEFAULT 'automatic_transition',
  duration_hours integer,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for phase_logs
CREATE INDEX IF NOT EXISTS idx_phase_logs_collection ON phase_logs(collection_name);
CREATE INDEX IF NOT EXISTS idx_phase_logs_changed_at ON phase_logs(changed_at);

-- Function to calculate phase end time
CREATE OR REPLACE FUNCTION calculate_phase_end_time(
  phase_name text,
  start_time timestamptz,
  gtd_hours integer,
  fcfs_hours integer,
  public_hours integer
) RETURNS timestamptz AS $$
BEGIN
  CASE phase_name
    WHEN 'GTD' THEN 
      RETURN start_time + (gtd_hours || ' hours')::interval;
    WHEN 'FCFS' THEN 
      RETURN start_time + (fcfs_hours || ' hours')::interval;
    WHEN 'PUBLIC' THEN 
      -- PUBLIC phase runs indefinitely unless public_hours is set
      IF public_hours IS NOT NULL THEN
        RETURN start_time + (public_hours || ' hours')::interval;
      ELSE
        RETURN NULL; -- No end time for PUBLIC
      END IF;
    ELSE
      RETURN NULL;
  END CASE;
END;
$$ LANGUAGE plpgsql;

-- Function to get next phase
CREATE OR REPLACE FUNCTION get_next_phase(current_phase text) RETURNS text AS $$
BEGIN
  CASE current_phase
    WHEN 'GTD' THEN RETURN 'FCFS';
    WHEN 'FCFS' THEN RETURN 'PUBLIC';
    WHEN 'PUBLIC' THEN RETURN 'ENDED';
    ELSE RETURN 'ENDED';
  END CASE;
END;
$$ LANGUAGE plpgsql;

-- Function to advance phase automatically
CREATE OR REPLACE FUNCTION advance_phase(collection_name_param text) 
RETURNS TABLE(success boolean, message text, new_phase text) AS $$
DECLARE
  current_config record;
  new_phase_name text;
  new_end_time timestamptz;
BEGIN
  -- Get current configuration
  SELECT * INTO current_config 
  FROM collection_config 
  WHERE collection_name = collection_name_param;
  
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Collection not found', ''::text;
    RETURN;
  END IF;
  
  -- Don't advance if paused
  IF current_config.paused THEN
    RETURN QUERY SELECT false, 'Collection is paused', current_config.current_phase;
    RETURN;
  END IF;
  
  -- Get next phase
  new_phase_name := get_next_phase(current_config.current_phase);
  
  -- Calculate new end time
  new_end_time := calculate_phase_end_time(
    new_phase_name,
    now(),
    current_config.gtd_duration_hours,
    current_config.fcfs_duration_hours,
    current_config.public_duration_hours
  );
  
  -- Update collection_config
  UPDATE collection_config SET
    current_phase = new_phase_name,
    phase_start_time = now(),
    phase_end_time = new_end_time,
    next_phase = get_next_phase(new_phase_name),
    updated_at = now()
  WHERE collection_name = collection_name_param;
  
  -- Log the phase change
  INSERT INTO phase_logs (collection_name, from_phase, to_phase, reason, duration_hours)
  VALUES (
    collection_name_param, 
    current_config.current_phase, 
    new_phase_name, 
    'automatic_transition',
    CASE new_phase_name
      WHEN 'GTD' THEN current_config.gtd_duration_hours
      WHEN 'FCFS' THEN current_config.fcfs_duration_hours  
      WHEN 'PUBLIC' THEN current_config.public_duration_hours
      ELSE NULL
    END
  );
  
  RETURN QUERY SELECT true, 'Phase advanced successfully', new_phase_name;
END;
$$ LANGUAGE plpgsql;

-- Function to reset to GTD phase
CREATE OR REPLACE FUNCTION reset_to_gtd(collection_name_param text)
RETURNS TABLE(success boolean, message text) AS $$
DECLARE
  gtd_end_time timestamptz;
  current_config record;
BEGIN
  -- Get current configuration
  SELECT * INTO current_config 
  FROM collection_config 
  WHERE collection_name = collection_name_param;
  
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Collection not found';
    RETURN;
  END IF;
  
  -- Calculate GTD end time
  gtd_end_time := calculate_phase_end_time(
    'GTD',
    now(),
    current_config.gtd_duration_hours,
    current_config.fcfs_duration_hours,
    current_config.public_duration_hours
  );
  
  -- Update to GTD phase
  UPDATE collection_config SET
    current_phase = 'GTD',
    phase_start_time = now(),
    phase_end_time = gtd_end_time,
    next_phase = 'FCFS',
    paused = false,
    cycle_start_time = now(),
    auto_advance = true,
    updated_at = now()
  WHERE collection_name = collection_name_param;
  
  -- Log the reset
  INSERT INTO phase_logs (collection_name, from_phase, to_phase, reason, changed_by)
  VALUES (collection_name_param, current_config.current_phase, 'GTD', 'manual_reset', 'admin');
  
  RETURN QUERY SELECT true, 'Successfully reset to GTD phase';
END;
$$ LANGUAGE plpgsql;

-- Function to extend current phase
CREATE OR REPLACE FUNCTION extend_phase(
  collection_name_param text, 
  additional_hours integer
) RETURNS TABLE(success boolean, message text) AS $$
DECLARE
  current_config record;
  new_end_time timestamptz;
BEGIN
  -- Get current configuration
  SELECT * INTO current_config 
  FROM collection_config 
  WHERE collection_name = collection_name_param;
  
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Collection not found';
    RETURN;
  END IF;
  
  -- Don't extend if phase doesn't have an end time (PUBLIC with no limit)
  IF current_config.phase_end_time IS NULL THEN
    RETURN QUERY SELECT false, 'Cannot extend unlimited phase';
    RETURN;
  END IF;
  
  -- Calculate new end time
  new_end_time := current_config.phase_end_time + (additional_hours || ' hours')::interval;
  
  -- Update phase duration
  UPDATE collection_config SET
    phase_end_time = new_end_time,
    updated_at = now()
  WHERE collection_name = collection_name_param;
  
  -- Log the extension
  INSERT INTO phase_logs (collection_name, from_phase, to_phase, reason, changed_by, duration_hours)
  VALUES (
    collection_name_param, 
    current_config.current_phase, 
    current_config.current_phase, 
    'phase_extended', 
    'admin',
    additional_hours
  );
  
  RETURN QUERY SELECT true, format('Phase extended by %s hours', additional_hours);
END;
$$ LANGUAGE plpgsql;

-- Update existing collections with proper phase timing
UPDATE collection_config SET
  gtd_duration_hours = 48, -- 2 days
  fcfs_duration_hours = 48, -- 2 days
  public_duration_hours = NULL, -- Unlimited
  phase_end_time = calculate_phase_end_time(
    current_phase,
    phase_start_time,
    48, -- GTD hours
    48, -- FCFS hours  
    NULL -- PUBLIC hours
  ),
  next_phase = get_next_phase(current_phase)
WHERE phase_end_time IS NULL;

-- Enable RLS for phase_logs
ALTER TABLE phase_logs ENABLE ROW LEVEL SECURITY;

-- Policies for phase_logs
CREATE POLICY "Allow read access for authenticated users on phase_logs" ON phase_logs
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow insert access for authenticated users on phase_logs" ON phase_logs
  FOR INSERT TO authenticated WITH CHECK (true);

COMMENT ON TABLE collection_config IS 'Production-ready phase management with automatic timing';
COMMENT ON TABLE phase_logs IS 'Audit log for all phase changes and extensions';
COMMENT ON FUNCTION advance_phase IS 'Automatically advance collection to next phase';
COMMENT ON FUNCTION reset_to_gtd IS 'Reset collection to GTD phase with 2-day timer';
COMMENT ON FUNCTION extend_phase IS 'Extend current phase duration by specified hours';