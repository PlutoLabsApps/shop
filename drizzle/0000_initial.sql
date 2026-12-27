CREATE TABLE products (
  id text PRIMARY KEY NOT NULL,
  slug text NOT NULL UNIQUE,
  active integer NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);

CREATE TABLE product_translations (
  product_id text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  locale text NOT NULL CHECK (locale IN ('cs', 'en')),
  name text NOT NULL,
  description text NOT NULL,
  PRIMARY KEY (product_id, locale)
);

CREATE TABLE variants (
  id text PRIMARY KEY NOT NULL,
  product_id text NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  model_id text NOT NULL,
  colour_id text NOT NULL,
  swatch text NOT NULL,
  available integer NOT NULL DEFAULT 0 CHECK (available IN (0, 1)),
  list_price_minor integer NOT NULL CHECK (list_price_minor >= 0),
  current_price_minor integer NOT NULL CHECK (current_price_minor >= 0),
  currency text NOT NULL DEFAULT 'CZK' CHECK (currency = 'CZK'),
  weight_grams integer NOT NULL CHECK (weight_grams > 0),
  max_quantity integer NOT NULL DEFAULT 10 CHECK (max_quantity BETWEEN 1 AND 10),
  sort_order integer NOT NULL,
  created_at integer NOT NULL,
  updated_at integer NOT NULL,
  CONSTRAINT variants_product_model_colour_unique UNIQUE (product_id, model_id, colour_id)
);
CREATE INDEX variants_product_available_idx ON variants(product_id, available);

CREATE TABLE variant_translations (
  variant_id text NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  locale text NOT NULL CHECK (locale IN ('cs', 'en')),
  model_label text NOT NULL,
  colour_label text NOT NULL,
  PRIMARY KEY (variant_id, locale)
);

CREATE TABLE orders (
  id text PRIMARY KEY NOT NULL,
  order_number text NOT NULL UNIQUE CHECK (order_number GLOB 'PL-[0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9]'),
  locale text NOT NULL CHECK (locale IN ('cs', 'en')),
  status text NOT NULL CHECK (status IN ('awaiting_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'returned', 'refunded')),
  payment_provider text NOT NULL CHECK (payment_provider = 'placeholder'),
  payment_status text NOT NULL CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  payment_reference text,
  paid_at integer,
  refunded_at integer,
  currency text NOT NULL CHECK (currency = 'CZK'),
  subtotal_minor integer NOT NULL CHECK (subtotal_minor >= 0),
  shipping_minor integer NOT NULL CHECK (shipping_minor >= 0),
  vat_minor integer NOT NULL CHECK (vat_minor >= 0),
  total_minor integer NOT NULL CHECK (total_minor = subtotal_minor + shipping_minor),
  vat_rate_bps integer NOT NULL CHECK (vat_rate_bps BETWEEN 0 AND 10000),
  vat_payer integer NOT NULL CHECK (vat_payer IN (0, 1)),
  customer_email text NOT NULL,
  customer_phone text NOT NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  company_name text,
  company_id text,
  vat_id text,
  billing_address_json text NOT NULL,
  delivery_method text NOT NULL CHECK (delivery_method IN ('packeta_box', 'packeta_branch', 'packeta_address')),
  delivery_country text NOT NULL CHECK (delivery_country IN ('CZ', 'SK')),
  delivery_address_json text,
  packeta_point_id text,
  packeta_point_snapshot_json text,
  home_carrier_id text,
  home_carrier_snapshot_json text,
  terms_version text NOT NULL,
  privacy_version text NOT NULL,
  terms_accepted_at integer NOT NULL,
  consent_ip_hash text,
  access_token_version integer NOT NULL DEFAULT 1 CHECK (access_token_version > 0),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at integer NOT NULL,
  updated_at integer NOT NULL,
  CHECK ((delivery_method = 'packeta_address') = (delivery_address_json IS NOT NULL)),
  CHECK ((delivery_method = 'packeta_address') = (home_carrier_id IS NOT NULL)),
  CHECK ((delivery_method != 'packeta_address') = (packeta_point_id IS NOT NULL))
);
CREATE INDEX orders_status_created_idx ON orders(status, created_at);
CREATE INDEX orders_customer_email_idx ON orders(customer_email);

CREATE TABLE order_sequences (
  year integer PRIMARY KEY NOT NULL,
  next_number integer NOT NULL CHECK (next_number BETWEEN 1 AND 1000000)
);

CREATE TABLE order_access_tokens (
  id text PRIMARY KEY NOT NULL,
  order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  token_version integer NOT NULL CHECK (token_version > 0),
  purpose text NOT NULL CHECK (purpose IN ('checkout', 'email', 'recovery')),
  created_at integer NOT NULL,
  expires_at integer NOT NULL,
  revoked_at integer,
  last_used_at integer
);
CREATE INDEX order_access_generation_idx ON order_access_tokens(order_id, token_version);
CREATE INDEX order_access_expiry_idx ON order_access_tokens(expires_at);

CREATE TABLE order_items (
  id text PRIMARY KEY NOT NULL,
  order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id text NOT NULL REFERENCES variants(id) ON DELETE RESTRICT,
  product_snapshot_json text NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  unit_list_minor integer NOT NULL CHECK (unit_list_minor >= 0),
  unit_current_minor integer NOT NULL CHECK (unit_current_minor >= 0),
  line_total_minor integer NOT NULL CHECK (line_total_minor = unit_current_minor * quantity),
  currency text NOT NULL CHECK (currency = 'CZK'),
  weight_grams integer NOT NULL CHECK (weight_grams > 0)
);
CREATE INDEX order_items_order_idx ON order_items(order_id);

CREATE TABLE order_events (
  id text PRIMARY KEY NOT NULL,
  order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  actor_type text NOT NULL CHECK (actor_type IN ('customer', 'admin', 'system', 'packeta')),
  actor_id text,
  event_type text NOT NULL,
  data_json text NOT NULL,
  created_at integer NOT NULL
);
CREATE INDEX order_events_order_created_idx ON order_events(order_id, created_at);
CREATE UNIQUE INDEX order_events_job_dedupe_unique ON order_events(order_id, event_type, json_extract(data_json, '$.jobId')) WHERE json_extract(data_json, '$.jobId') IS NOT NULL;
CREATE TRIGGER order_events_append_only BEFORE UPDATE ON order_events
BEGIN SELECT RAISE(ABORT, 'order_events_append_only'); END;

CREATE TABLE order_notes (
  id text PRIMARY KEY NOT NULL,
  order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  admin_email text NOT NULL,
  body text NOT NULL,
  created_at integer NOT NULL
);
CREATE INDEX order_notes_order_idx ON order_notes(order_id, created_at);
CREATE TRIGGER order_notes_immutable BEFORE UPDATE ON order_notes
BEGIN SELECT RAISE(ABORT, 'order_notes_immutable'); END;

CREATE TABLE idempotency_keys (
  key text NOT NULL,
  route text NOT NULL,
  request_hash text NOT NULL,
  order_id text NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  response_json text NOT NULL,
  created_at integer NOT NULL,
  expires_at integer NOT NULL,
  PRIMARY KEY (route, key),
  CONSTRAINT idempotency_route_key_unique UNIQUE (route, key)
);
CREATE INDEX idempotency_expiry_idx ON idempotency_keys(expires_at);

CREATE TABLE packeta_points (
  kind text NOT NULL CHECK (kind IN ('box', 'branch')),
  id text NOT NULL,
  locale text NOT NULL CHECK (locale IN ('cs', 'en')),
  country_code text NOT NULL CHECK (country_code IN ('CZ', 'SK')),
  name text NOT NULL,
  street text NOT NULL,
  city text NOT NULL,
  postal_code text NOT NULL,
  latitude real NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude real NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  active integer NOT NULL CHECK (active IN (0, 1)),
  display_frontend integer NOT NULL CHECK (display_frontend IN (0, 1)),
  wheelchair_accessible integer CHECK (wheelchair_accessible IN (0, 1) OR wheelchair_accessible IS NULL),
  max_weight_grams integer,
  opening_hours_json text NOT NULL,
  url text,
  raw_safe_json text NOT NULL,
  synced_at integer NOT NULL,
  PRIMARY KEY (kind, id, locale)
);
CREATE INDEX packeta_points_country_kind_idx ON packeta_points(country_code, kind, active, display_frontend);
CREATE INDEX packeta_points_synced_idx ON packeta_points(synced_at);

CREATE TABLE packeta_carriers (
  id text PRIMARY KEY NOT NULL,
  country_code text NOT NULL CHECK (country_code IN ('CZ', 'SK')),
  name text NOT NULL,
  available integer NOT NULL CHECK (available IN (0, 1)),
  api_allowed integer NOT NULL CHECK (api_allowed IN (0, 1)),
  separate_house_number integer NOT NULL CHECK (separate_house_number IN (0, 1)),
  requires_email integer NOT NULL CHECK (requires_email IN (0, 1)),
  requires_phone integer NOT NULL CHECK (requires_phone IN (0, 1)),
  requires_size integer NOT NULL CHECK (requires_size IN (0, 1)),
  max_weight_grams integer,
  currency text NOT NULL,
  raw_safe_json text NOT NULL,
  synced_at integer NOT NULL
);
CREATE INDEX packeta_carriers_country_idx ON packeta_carriers(country_code, available, api_allowed);

CREATE TABLE packeta_feed_state (
  feed_kind text NOT NULL CHECK (feed_kind IN ('box', 'branch', 'carrier')),
  locale text NOT NULL CHECK (locale IN ('cs', 'en')),
  last_success_at integer,
  last_attempt_at integer NOT NULL,
  safe_error text,
  payload_hash text,
  PRIMARY KEY (feed_kind, locale)
);

CREATE TABLE shipments (
  id text PRIMARY KEY NOT NULL,
  order_id text NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('not_created', 'pending', 'created', 'submitted', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'returning', 'returned', 'cancelled', 'error')),
  creation_attempt integer NOT NULL DEFAULT 1 CHECK (creation_attempt > 0),
  packeta_packet_id text,
  barcode text,
  carrier_id text,
  courier_number text,
  label_path text,
  last_status_code text,
  last_synced_at integer,
  stored_until integer,
  safe_error text,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
CREATE UNIQUE INDEX shipments_packet_unique ON shipments(packeta_packet_id) WHERE packeta_packet_id IS NOT NULL;
CREATE INDEX shipments_status_idx ON shipments(status);

CREATE TABLE shipment_events (
  id text PRIMARY KEY NOT NULL,
  shipment_id text NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
  source text NOT NULL,
  external_code text NOT NULL,
  occurred_at integer NOT NULL,
  safe_status_text text,
  external_tracking_code text NOT NULL DEFAULT '',
  data_json text NOT NULL,
  CONSTRAINT shipment_event_dedupe_unique UNIQUE (shipment_id, source, external_code, occurred_at, external_tracking_code)
);
CREATE INDEX shipment_events_shipment_idx ON shipment_events(shipment_id, occurred_at);

CREATE TABLE invoices (
  id text PRIMARY KEY NOT NULL,
  order_id text NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
  invoice_number text NOT NULL UNIQUE CHECK (invoice_number GLOB 'INV-[0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9]'),
  status text NOT NULL CHECK (status = 'issued'),
  artifact_status text NOT NULL CHECK (artifact_status IN ('pending', 'ready', 'failed')),
  locale text NOT NULL CHECK (locale IN ('cs', 'en')),
  issued_at integer NOT NULL,
  taxable_supply_date text NOT NULL,
  supplier_snapshot_json text NOT NULL,
  customer_snapshot_json text NOT NULL,
  delivery_snapshot_json text NOT NULL,
  currency text NOT NULL CHECK (currency = 'CZK'),
  subtotal_minor integer NOT NULL,
  shipping_minor integer NOT NULL,
  vat_minor integer NOT NULL,
  total_minor integer NOT NULL CHECK (total_minor = subtotal_minor + shipping_minor),
  vat_rate_bps integer NOT NULL,
  vat_payer integer NOT NULL CHECK (vat_payer IN (0, 1)),
  payment_reference text,
  pdf_path text,
  created_at integer NOT NULL
);

CREATE TABLE invoice_items (
  id text PRIMARY KEY NOT NULL,
  invoice_id text NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('product', 'shipping')),
  description_json text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_gross_minor integer NOT NULL,
  line_gross_minor integer NOT NULL,
  line_net_minor integer NOT NULL,
  line_vat_minor integer NOT NULL CHECK (line_gross_minor = line_net_minor + line_vat_minor),
  vat_rate_bps integer NOT NULL,
  sort_order integer NOT NULL
);
CREATE INDEX invoice_items_invoice_sort_idx ON invoice_items(invoice_id, sort_order);

CREATE TABLE invoice_sequences (
  year integer PRIMARY KEY NOT NULL,
  next_number integer NOT NULL CHECK (next_number BETWEEN 1 AND 1000000)
);

CREATE TABLE admin_sessions (
  id_hash text PRIMARY KEY NOT NULL,
  email text NOT NULL,
  name text NOT NULL,
  csrf_context_hash text NOT NULL,
  created_at integer NOT NULL,
  last_seen_at integer NOT NULL,
  idle_expires_at integer NOT NULL,
  absolute_expires_at integer NOT NULL,
  revoked_at integer
);
CREATE INDEX admin_sessions_idle_expiry_idx ON admin_sessions(idle_expires_at);
CREATE INDEX admin_sessions_absolute_expiry_idx ON admin_sessions(absolute_expires_at);

CREATE TABLE emails (
  id text PRIMARY KEY NOT NULL,
  order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('order_confirmation', 'payment_received', 'shipment_shipped', 'shipment_ready_for_pickup', 'shipment_delivered', 'order_cancelled', 'order_refunded', 'tracking_link')),
  locale text NOT NULL CHECK (locale IN ('cs', 'en')),
  to_email text NOT NULL,
  from_email text NOT NULL,
  subject text NOT NULL DEFAULT '',
  text_body text NOT NULL DEFAULT '',
  html_body text NOT NULL DEFAULT '',
  status text NOT NULL CHECK (status IN ('queued', 'sending', 'sent', 'failed')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  provider_message_id text,
  safe_error text,
  next_attempt_at integer,
  sent_at integer,
  manual_resend integer NOT NULL DEFAULT 0 CHECK (manual_resend IN (0, 1)),
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
CREATE INDEX emails_order_idx ON emails(order_id, created_at);
CREATE INDEX emails_unsent_idx ON emails(status, next_attempt_at);

CREATE TABLE email_attempts (
  id text PRIMARY KEY NOT NULL,
  email_id text NOT NULL REFERENCES emails(id) ON DELETE CASCADE,
  attempt_number integer NOT NULL CHECK (attempt_number > 0),
  started_at integer NOT NULL,
  finished_at integer,
  status text NOT NULL,
  safe_error text,
  provider_message_id text,
  CONSTRAINT email_attempt_number_unique UNIQUE (email_id, attempt_number)
);

CREATE TABLE jobs (
  id text PRIMARY KEY NOT NULL,
  type text NOT NULL CHECK (type IN ('email', 'invoice', 'create_packet', 'sync_packet', 'packeta_feed', 'cleanup')),
  dedupe_key text NOT NULL UNIQUE,
  payload_json text NOT NULL,
  status text NOT NULL CHECK (status IN ('queued', 'running', 'done', 'failed')),
  result_code text,
  dispatch_state text CHECK (dispatch_state IN ('not_dispatched', 'possibly_dispatched', 'committed') OR dispatch_state IS NULL),
  dispatch_marked_at integer,
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts integer NOT NULL DEFAULT 8 CHECK (max_attempts BETWEEN 1 AND 8),
  run_at integer NOT NULL,
  locked_at integer,
  locked_by text,
  lease_token text,
  lease_expires_at integer,
  last_safe_error text,
  created_at integer NOT NULL,
  updated_at integer NOT NULL,
  CHECK ((type = 'create_packet' AND dispatch_state IS NOT NULL) OR (type != 'create_packet' AND dispatch_state IS NULL AND dispatch_marked_at IS NULL)),
  CHECK ((dispatch_state IN ('possibly_dispatched', 'committed') AND dispatch_marked_at IS NOT NULL) OR (dispatch_state = 'not_dispatched' AND dispatch_marked_at IS NULL) OR dispatch_state IS NULL)
);
CREATE UNIQUE INDEX jobs_lease_token_unique ON jobs(lease_token) WHERE lease_token IS NOT NULL;
CREATE INDEX jobs_active_run_idx ON jobs(status, run_at);
CREATE INDEX jobs_lease_expiry_idx ON jobs(status, lease_expires_at);
CREATE INDEX jobs_type_status_idx ON jobs(type, status);

CREATE TABLE rate_limits (
  key_hash text NOT NULL,
  bucket_started_at integer NOT NULL,
  count integer NOT NULL CHECK (count >= 0),
  expires_at integer NOT NULL,
  PRIMARY KEY (key_hash, bucket_started_at)
);
CREATE INDEX rate_limits_expiry_idx ON rate_limits(expires_at);
