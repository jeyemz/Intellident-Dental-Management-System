-- Migration script to make duration field optional with default value
-- Run this if you have an existing database with the appointments table

USE intellident_db;

-- Alter the appointments table to make duration optional with default
ALTER TABLE appointments 
MODIFY COLUMN duration INT DEFAULT 30;

-- Note: This will set duration to 30 for any existing NULL values
UPDATE appointments 
SET duration = 30 
WHERE duration IS NULL;
