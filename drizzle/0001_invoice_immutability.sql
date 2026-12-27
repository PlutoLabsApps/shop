ALTER TABLE invoices ADD COLUMN artifact_safe_error text;
ALTER TABLE emails ADD COLUMN display_from text NOT NULL DEFAULT 'Plutolabs';
ALTER TABLE emails ADD COLUMN reply_to text;

CREATE TABLE invoice_order_snapshots (
  invoice_id text PRIMARY KEY NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
  order_number text NOT NULL CHECK (order_number GLOB 'PL-[0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9]')
);

CREATE TRIGGER invoices_immutable_update
BEFORE UPDATE OF id, order_id, invoice_number, status, locale, issued_at,
  taxable_supply_date, supplier_snapshot_json, customer_snapshot_json,
  delivery_snapshot_json, currency, subtotal_minor, shipping_minor, vat_minor,
  total_minor, vat_rate_bps, vat_payer, payment_reference, created_at
ON invoices
BEGIN
  SELECT RAISE(ABORT, 'issued_invoice_immutable');
END;

CREATE TRIGGER invoices_immutable_delete
BEFORE DELETE ON invoices
BEGIN
  SELECT RAISE(ABORT, 'issued_invoice_immutable');
END;

CREATE TRIGGER invoice_order_snapshots_immutable_update
BEFORE UPDATE ON invoice_order_snapshots
BEGIN
  SELECT RAISE(ABORT, 'issued_invoice_order_immutable');
END;

CREATE TRIGGER invoice_order_snapshots_immutable_delete
BEFORE DELETE ON invoice_order_snapshots
BEGIN
  SELECT RAISE(ABORT, 'issued_invoice_order_immutable');
END;

CREATE TRIGGER invoice_items_immutable_insert
BEFORE INSERT ON invoice_items
WHEN EXISTS (
  SELECT 1 FROM invoice_order_snapshots WHERE invoice_id = NEW.invoice_id
)
BEGIN
  SELECT RAISE(ABORT, 'issued_invoice_item_immutable');
END;

CREATE TRIGGER invoice_items_immutable_update
BEFORE UPDATE ON invoice_items
BEGIN
  SELECT RAISE(ABORT, 'issued_invoice_item_immutable');
END;

CREATE TRIGGER invoice_items_immutable_delete
BEFORE DELETE ON invoice_items
BEGIN
  SELECT RAISE(ABORT, 'issued_invoice_item_immutable');
END;
