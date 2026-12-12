-- Product reviews from customers who bought and received the product.
CREATE TABLE reviews (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id   BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE, -- the version they bought
  -- Every platform version of a game shares one key, so they share reviews (a review is about
  -- the game, not the disc). Other products use their own id.
  group_key    TEXT NOT NULL,
  rating       SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title        TEXT CHECK (char_length(title) <= 120),
  body         TEXT NOT NULL CHECK (char_length(body) BETWEEN 10 AND 2000),
  -- New reviews wait for staff; only approved ones are shown or counted in the average
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  moderated_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  moderated_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, group_key) -- one review per customer per product (per game, for games)
);

CREATE INDEX reviews_shown ON reviews (group_key, created_at DESC) WHERE status = 'approved';
CREATE INDEX reviews_waiting ON reviews (created_at) WHERE status = 'pending';
