-- Remove "Phone Consult & NPM Appointment Prep" from the SOP library.
-- Hidden (isActive = false), not deleted: training modules that link to it keep
-- working, and the weekly Drive sync never reactivates an existing SOP.
-- To restore: set isActive = true for this googleDocId.
UPDATE `sops` SET `isActive` = false
WHERE `googleDocId` = '1mXh6_M7xLXHX0Au0cTAcGZH_5WiO1WGXAYZPdEKm-YM';
