-- Paystack's own ID for the refund: its status endpoint only accepts this
ALTER TABLE refunds ADD COLUMN provider_refund_id BIGINT;