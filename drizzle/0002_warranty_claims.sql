CREATE TABLE warranty_claims (
  id text PRIMARY KEY NOT NULL,
  order_number text NOT NULL CHECK (order_number GLOB 'PL-[0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9]'),
  email text NOT NULL,
  description text NOT NULL,
  locale text NOT NULL CHECK (locale IN ('cs', 'en')),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_review', 'resolved', 'rejected')),
  created_at integer NOT NULL
);
CREATE INDEX warranty_claims_order_number_idx ON warranty_claims(order_number);
CREATE INDEX warranty_claims_status_created_idx ON warranty_claims(status, created_at);
