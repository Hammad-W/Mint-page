-- EMERGENCY PHASE TIMING FIX
-- Run this immediately to fix the "not live" and "no time available" issues

-- First, let's reset all collections to GTD with proper timing
UPDATE collection_config SET
  current_phase = 'GTD',
  phase_start_time = now(),
  phase_end_time = now() + interval '48 hours', -- GTD runs for 48 hours
  next_phase = 'FCFS',
  gtd_duration_hours = 48,
  fcfs_duration_hours = 48, 
  public_duration_hours = NULL, -- Unlimited
  paused = false,
  auto_advance = true,
  cycle_start_time = now(),
  updated_at = now()
WHERE collection_name IN ('common', 'rare', 'epic', 'legendary');

-- Verify the update
SELECT 
  collection_name,
  current_phase,
  phase_start_time,
  phase_end_time,
  paused,
  auto_advance,
  gtd_duration_hours,
  fcfs_duration_hours
FROM collection_config 
ORDER BY collection_name;