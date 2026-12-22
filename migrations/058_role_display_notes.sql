-- #500 (Mew 11/27, A): an editable display name replaces the ROLE_DISPLAY_NAMES
-- map that was hardcoded in VolunteerInfo.tsx. #472: admin-only notes on what
-- each role is for. NULL display_name = show the role name.
SET @@system_versioning_alter_history = KEEP;
ALTER TABLE op_roles
  ADD COLUMN IF NOT EXISTS display_name VARCHAR(128) NULL AFTER role,
  ADD COLUMN IF NOT EXISTS notes TEXT NULL;
UPDATE op_roles SET
  display_name = CASE role
    WHEN 'CounterCultureCamp' THEN 'Camping with Counter Culture'
    WHEN 'CensusLabCamp' THEN 'Camping with Census Lab'
    WHEN 'CensusTicket' THEN 'Census Ticket'
    WHEN 'BurnerProfileUpdated' THEN 'Burner Profile Updated'
    WHEN 'OtherSAP' THEN 'Other SAP'
    WHEN 'TrainingCensusBasicsComplete' THEN 'Training: Census Basics'
    WHEN 'TrainingRandomSamplingComplete' THEN 'Training: Random Sampling'
    WHEN 'TrainingOutReachComplete' THEN 'Training: OutReach'
    WHEN 'TrainingDataEntryWizComplete' THEN 'Training: Data Entry Wiz'
    WHEN 'TrainingDataBeastDriverComplete' THEN 'Training: Data Beast Driver'
    WHEN 'TrainingWelcomeComplete' THEN 'Training: Welcome'
  END,
  changed_by = -9
WHERE display_name IS NULL
  AND role IN ('CounterCultureCamp', 'CensusLabCamp', 'CensusTicket',
    'BurnerProfileUpdated', 'OtherSAP', 'TrainingCensusBasicsComplete',
    'TrainingRandomSamplingComplete', 'TrainingOutReachComplete',
    'TrainingDataEntryWizComplete', 'TrainingDataBeastDriverComplete',
    'TrainingWelcomeComplete');
