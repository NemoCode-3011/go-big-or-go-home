-- Up to 3 photos per message, stored as R2 links
ALTER TABLE order_problem_messages ADD COLUMN image_urls TEXT[] NOT NULL DEFAULT '{}';

-- When the customer last read the conversation; staff replies after this are "unread"
ALTER TABLE order_problems ADD COLUMN customer_seen_at TIMESTAMPTZ NOT NULL DEFAULT now();