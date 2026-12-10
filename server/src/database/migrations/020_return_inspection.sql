-- A return can now be declined after inspection (for example, damage caused by the customer)
ALTER TABLE returns DROP CONSTRAINT returns_status_check;
ALTER TABLE returns ADD CONSTRAINT returns_status_check
  CHECK (status IN ('requested', 'approved', 'rejected', 'received', 'refunded', 'declined'));