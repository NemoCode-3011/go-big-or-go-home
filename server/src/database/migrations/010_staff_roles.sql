-- Staff roles. Customers stay 'customer'; staff are 'owner', 'manager' or 'support'.
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'users'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE users DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

UPDATE users SET role = 'owner' WHERE role = 'admin'; -- anyone who was "admin" becomes an owner

ALTER TABLE users
  ADD CONSTRAINT users_role_check CHECK (role IN ('customer', 'owner', 'manager', 'support'));

-- Who did what in the admin, and when. Kept even if the staff member is later removed.
CREATE TABLE admin_actions (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     BIGINT REFERENCES users(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,            -- e.g. 'order.shipped', 'inventory.adjusted', 'team.role_changed'
  entity_type TEXT NOT NULL,            -- 'order', 'product', 'variant', 'user', ...
  entity_id   TEXT,                     -- text, so order references like 'GB-1042' fit as well as numeric ids
  details     JSONB NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX admin_actions_entity ON admin_actions (entity_type, entity_id, created_at DESC);
CREATE INDEX admin_actions_recent ON admin_actions (created_at DESC);