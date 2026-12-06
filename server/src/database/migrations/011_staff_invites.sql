-- Invitations for people who don't have an account yet (or haven't verified their email).
-- Only a hash of the link's token is stored, like your password-reset tokens.
CREATE TABLE staff_invites (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email       TEXT NOT NULL CHECK (email = lower(email)),
  role        TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'support')),
  token_hash  TEXT NOT NULL UNIQUE,
  invited_by  BIGINT REFERENCES users(id) ON DELETE SET NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- At most one open invite per email; sending a new one cancels the old one first
CREATE UNIQUE INDEX staff_invites_one_open ON staff_invites (email) WHERE accepted_at IS NULL AND revoked_at IS NULL;