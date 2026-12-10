-- Refund-in-progress is a real return state, so two staff requests cannot refund it twice.
ALTER TABLE returns DROP CONSTRAINT IF EXISTS returns_status_check;
ALTER TABLE returns ADD CONSTRAINT returns_status_check
  CHECK (status IN ('requested', 'approved', 'rejected', 'received', 'refunding', 'refunded', 'declined'));

DROP INDEX IF EXISTS returns_one_open;
CREATE UNIQUE INDEX returns_one_open ON returns (order_id)
  WHERE status IN ('requested', 'approved', 'received', 'refunding');

-- Link a refund to at most one return. Older refunds without a return remain valid.
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS return_id BIGINT REFERENCES returns(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS refunds_one_per_return ON refunds(return_id)
  WHERE return_id IS NOT NULL;

-- Record discounts used beyond their configured global or per-customer limit.
ALTER TABLE payment_discrepancies DROP CONSTRAINT IF EXISTS payment_discrepancies_type_check;
ALTER TABLE payment_discrepancies ADD CONSTRAINT payment_discrepancies_type_check
  CHECK (type IN (
    'amount_mismatch',
    'currency_mismatch',
    'stock_unavailable',
    'paid_after_failure',
    'duplicate_charge',
    'discount_over_limit'
  ));
