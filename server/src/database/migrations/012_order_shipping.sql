-- Who's carrying the parcel, shown next to the tracking number
ALTER TABLE orders ADD COLUMN courier TEXT;

-- The admin order tabs filter by status and sort by date
CREATE INDEX orders_fulfilment ON orders (fulfilment_status, created_at);