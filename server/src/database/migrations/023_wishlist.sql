-- Products a signed-in customer has saved for later. Guests keep theirs in the browser
-- until they sign in, then it's merged in here.
CREATE TABLE wishlist_items (
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id) -- a product can only be saved once
);
