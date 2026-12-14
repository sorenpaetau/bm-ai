-- B&M.ai database schema. Applied by `npm run db:migrate` (idempotent).
-- Add changes as new statements at the bottom using IF NOT EXISTS so re-running is safe.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- A manufacturer (brand) account.
CREATE TABLE IF NOT EXISTS companies (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  vertical      text NOT NULL CHECK (vertical IN ('wine_spirits', 'cosmetics', 'pharmaceutical', 'retail')),
  address       text,
  city          text,
  state         text,
  zip           text,
  website       text,
  -- Brand verification: a page can only go live once an admin (or domain check) verifies the company.
  verified_at   timestamptz,
  plan          text NOT NULL DEFAULT 'starter' CHECK (plan IN ('starter', 'silver', 'gold', 'platinum')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- People who log in. company_id is null for B&M.ai staff (role = 'bm_admin').
CREATE TABLE IF NOT EXISTS users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     uuid REFERENCES companies(id) ON DELETE CASCADE,
  email          text NOT NULL UNIQUE,
  password_hash  text NOT NULL,
  first_name     text,
  last_name      text,
  title          text,
  role           text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'editor', 'bm_admin')),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id          text PRIMARY KEY,               -- random token stored in an httpOnly cookie
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- A product / SKU and its landing page. The page content lives in `content` (see src/lib/landing.ts).
CREATE TABLE IF NOT EXISTS products (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  sku           text NOT NULL,
  name          text NOT NULL,
  description   text,
  slug          text NOT NULL UNIQUE,         -- public URL: /p/{slug}
  status        text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  content       jsonb NOT NULL DEFAULT '{}'::jsonb,   -- draft content being edited
  published_content jsonb,                            -- what consumers see; copied from content on publish
  published_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, sku)
);

-- A batch of tags ordered or generated together for one product.
CREATE TABLE IF NOT EXISTS tag_batches (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  product_id  uuid REFERENCES products(id) ON DELETE SET NULL,
  tag_type    text NOT NULL DEFAULT 'standard' CHECK (tag_type IN ('standard', 'custom_print', 'wet_inlay')),
  quantity    integer NOT NULL CHECK (quantity > 0),
  label       text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- One physical tag. The tag stores https://{host}/t/{code}; the server decides where it goes.
-- Never encode the landing page URL on the tag itself (see CLAUDE.md, "Redirect layer").
CREATE TABLE IF NOT EXISTS tags (
  code        text PRIMARY KEY,               -- short random code, e.g. 'K7Q2MX9A'
  batch_id    uuid REFERENCES tag_batches(id) ON DELETE CASCADE,
  company_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  product_id  uuid REFERENCES products(id) ON DELETE SET NULL,
  -- Optional override; null means "go to the product's landing page". Phase 2 campaigns set this.
  destination_url text,
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tags_product_idx ON tags (product_id);

-- One scan (NFC tap or QR scan) of a tag, or a direct visit to a landing page (tag_code null).
CREATE TABLE IF NOT EXISTS taps (
  id          bigserial PRIMARY KEY,
  tag_code    text REFERENCES tags(code) ON DELETE SET NULL,
  product_id  uuid REFERENCES products(id) ON DELETE CASCADE,
  company_id  uuid REFERENCES companies(id) ON DELETE CASCADE,
  source      text NOT NULL DEFAULT 'nfc' CHECK (source IN ('nfc', 'qr', 'link')),
  visitor_id  text,                           -- random first-party cookie id, not personal data on its own
  device_type text,                           -- 'mobile' | 'tablet' | 'desktop'
  os          text,                           -- 'ios' | 'android' | 'other'
  country     text,
  region      text,
  city        text,                           -- coarse location from IP headers only, never precise GPS
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS taps_product_time_idx ON taps (product_id, created_at);
CREATE INDEX IF NOT EXISTS taps_company_time_idx ON taps (company_id, created_at);

-- A consumer who opted in on a landing page (e.g. "Register this bottle", "Get event invites").
CREATE TABLE IF NOT EXISTS optins (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  company_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  email       text,
  phone       text,
  first_name  text,
  consent_text text NOT NULL,                 -- exact wording the consumer agreed to
  tag_code    text,
  visitor_id  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Contact Us form submissions from the marketing site.
CREATE TABLE IF NOT EXISTS contact_requests (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name  text NOT NULL,
  last_name   text NOT NULL,
  email       text NOT NULL,
  phone       text,
  company     text,
  product     text,
  message     text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Free starter kit (10 tags) requests.
CREATE TABLE IF NOT EXISTS starter_kit_requests (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    uuid REFERENCES companies(id) ON DELETE SET NULL,
  company_name  text NOT NULL,
  contact_name  text NOT NULL,
  email         text NOT NULL,
  phone         text,
  shipping_address text NOT NULL,
  product_description text NOT NULL,
  status        text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'approved', 'shipped', 'declined')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Tag order quotes. Line items and totals are computed by src/lib/pricing.ts and stored as a snapshot.
CREATE TABLE IF NOT EXISTS quotes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  lines       jsonb NOT NULL,
  total_cents integer NOT NULL,
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'invoiced', 'paid', 'cancelled')),
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Portal tag order requests: who asked, and any notes (delivery date, artwork). Status 'sent' = requested.
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS notes text;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS requested_by uuid REFERENCES users(id) ON DELETE SET NULL;

-- Card payments with Stripe Checkout (tag orders and hosting plans).
-- A tag order that goes to Stripe Checkout starts as 'draft' and becomes 'paid' once Stripe confirms payment.
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS stripe_session_id text;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS stripe_payment_intent_id text;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS paid_at timestamptz;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS amount_paid_cents integer;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS ship_to jsonb;            -- { name, phone, address: { line1, city, ... } } from Checkout
CREATE UNIQUE INDEX IF NOT EXISTS quotes_stripe_session_idx ON quotes (stripe_session_id);
-- New status 'shipped': B&M.ai has programmed and sent the tags. (Drop and re-add so re-running is safe.)
ALTER TABLE quotes DROP CONSTRAINT IF EXISTS quotes_status_check;
ALTER TABLE quotes ADD CONSTRAINT quotes_status_check
  CHECK (status IN ('draft', 'sent', 'accepted', 'invoiced', 'paid', 'shipped', 'cancelled'));

-- Hosting plan billing. companies.plan is the plan they pay for; 'starter' means none.
ALTER TABLE companies ADD COLUMN IF NOT EXISTS plan_interval text CHECK (plan_interval IN ('month', 'year'));
ALTER TABLE companies ADD COLUMN IF NOT EXISTS stripe_customer_id text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS stripe_subscription_id text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS plan_status text;     -- Stripe subscription status, e.g. 'active', 'past_due'
-- The hosting checkout most recently opened. Opening a new one expires the old one, so two tabs can't start two plans.
ALTER TABLE companies ADD COLUMN IF NOT EXISTS plan_checkout_session_id text;
-- 'test' or 'live': which Stripe mode the customer/subscription ids above belong to. Test ids are ignored in live mode.
ALTER TABLE companies ADD COLUMN IF NOT EXISTS stripe_mode text;

-- Small key/value store for app settings, e.g. the Stripe webhook signing secret created at deploy time.
CREATE TABLE IF NOT EXISTS app_settings (
  key         text PRIMARY KEY,
  value       text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- New market: consumer electronics. (Drop and re-add so re-running is safe.)
ALTER TABLE companies DROP CONSTRAINT IF EXISTS companies_vertical_check;
ALTER TABLE companies ADD CONSTRAINT companies_vertical_check
  CHECK (vertical IN ('wine_spirits', 'cosmetics', 'pharmaceutical', 'retail', 'electronics'));

-- Genuine product check (Nov 2026): the landing page counts a tag's scans and finds its first one.
CREATE INDEX IF NOT EXISTS taps_tag_time_idx ON taps (tag_code, created_at);

-- Photos brands upload in the page builder (main photo, a strip of pictures under each topic, logo,
-- product and people photos). The browser shrinks each photo to at most 1600px and strips its
-- metadata (e.g. GPS) before upload, so they are small. Served at /media/{id} with a long cache.
CREATE TABLE IF NOT EXISTS uploads (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  product_id    uuid REFERENCES products(id) ON DELETE SET NULL,
  uploaded_by   uuid REFERENCES users(id) ON DELETE SET NULL,
  content_type  text NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  bytes         bytea NOT NULL,
  size_bytes    integer NOT NULL,
  width         integer,
  height        integer,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS uploads_company_idx ON uploads (company_id, created_at DESC);

-- AI page drafts: the brand's own web pages the AI writer may read (product page, about page). Max 5.
ALTER TABLE products ADD COLUMN IF NOT EXISTS brand_links text[] NOT NULL DEFAULT '{}';

-- Sign-off at Publish (Nov 2026): who approved a page, when, the exact statement they agreed to, and
-- the page exactly as it went live. A new row every time a page is published.
CREATE TABLE IF NOT EXISTS page_signoffs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id    uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  company_id    uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id       uuid REFERENCES users(id) ON DELETE SET NULL,
  signer_name   text NOT NULL,
  signer_email  text NOT NULL,
  statement     text NOT NULL,
  content       jsonb NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS page_signoffs_product_idx ON page_signoffs (product_id, created_at DESC);

-- Create a page starts with a market template dropdown (Jens, Nov 16 2026), so a product can use a
-- different market template than its company's main one. Empty = the company's market.
ALTER TABLE products ADD COLUMN IF NOT EXISTS vertical text;
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_vertical_check;
ALTER TABLE products ADD CONSTRAINT products_vertical_check
  CHECK (vertical IS NULL OR vertical IN ('wine_spirits', 'cosmetics', 'pharmaceutical', 'retail', 'electronics'));

-- B&M.ai builds the first page for a winery and hands it over (Jens, Nov 18 2026). Staff create the
-- company and its pages from the admin page, then make a one-time link for the winery's contact. The
-- link lets them set a password and take the account over. Only a hash of the link's token is stored.
CREATE TABLE IF NOT EXISTS handovers (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  created_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz
);
CREATE INDEX IF NOT EXISTS handovers_company_idx ON handovers (company_id, created_at DESC);
-- Companies B&M.ai started for a winery (shown on the admin page until the winery takes over).
ALTER TABLE companies ADD COLUMN IF NOT EXISTS started_by_bm boolean NOT NULL DEFAULT false;
-- Contact Us messages get a status on the admin page, like starter kit requests (launch, Dec 2026).
ALTER TABLE contact_requests ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'new';

-- What shoppers tap on a live page (Jens, Nov 26 2026: show wineries "the analytics for consumers
-- clicking ... on the winery's website, such as Shop, Gift Sets, Memberships"). One row per tap on a
-- button or link that leaves the page. `kind` groups buttons by what they lead to (clicks.ts).
CREATE TABLE IF NOT EXISTS link_clicks (
  id          bigserial PRIMARY KEY,
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  company_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  tag_code    text,
  visitor_id  text,
  label       text NOT NULL,
  url         text NOT NULL,
  kind        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS link_clicks_company_idx ON link_clicks (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS link_clicks_product_idx ON link_clicks (product_id, created_at DESC);

-- Jens's five-winery test (Nov 28 2026): accounts B&M started for real wineries to show them test pages
-- (src/lib/winery-tests). `test_pack` names the test; `sample_numbers` marks analytics filled with
-- made-up numbers to show how the dashboard works, so the portal can say so.
ALTER TABLE companies ADD COLUMN IF NOT EXISTS test_pack text;
CREATE UNIQUE INDEX IF NOT EXISTS companies_test_pack_idx ON companies (test_pack) WHERE test_pack IS NOT NULL;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS sample_numbers boolean NOT NULL DEFAULT false;

-- ---------------------------------------------------------------- Ready for real customers (Dec 2026)

-- Per-page pricing replaces the Silver/Gold/Platinum hosting plans (Jens and soren, Dec 7-10 2026): each
-- page costs a fee per year it is live, staged down to free (src/lib/pricing.ts). A page's years count from
-- the day it FIRST went live (`live_since`; later publishes don't move it).
ALTER TABLE products ADD COLUMN IF NOT EXISTS live_since timestamptz;
UPDATE products p
SET live_since = COALESCE((SELECT min(s.created_at) FROM page_signoffs s WHERE s.product_id = p.id), p.published_at)
WHERE p.live_since IS NULL AND p.published_at IS NOT NULL;

-- One row per page per paid year: what it costs and whether it's paid. Years that cost nothing get no row.
-- `free_kit` marks the free kit's page (its first year is free); a company has at most one.
CREATE TABLE IF NOT EXISTS page_fees (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id    uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  company_id    uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  year          integer NOT NULL CHECK (year >= 1),
  amount_cents  integer NOT NULL CHECK (amount_cents >= 0),
  free_kit      boolean NOT NULL DEFAULT false,
  status        text NOT NULL DEFAULT 'due' CHECK (status IN ('due', 'invoiced', 'paid', 'waived')),
  stripe_session_id text,
  stripe_payment_intent_id text,
  paid_at       timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, year)
);
CREATE UNIQUE INDEX IF NOT EXISTS page_fees_free_kit_idx ON page_fees (company_id) WHERE free_kit;
CREATE INDEX IF NOT EXISTS page_fees_company_idx ON page_fees (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS page_fees_session_idx ON page_fees (stripe_session_id);

-- Made-up demo brands (Ridgeline Cellars and the market demos) never get page fees.
ALTER TABLE companies ADD COLUMN IF NOT EXISTS demo boolean NOT NULL DEFAULT false;

-- B&M builds every page; wineries review, edit, ask for changes, approve and publish (Jens, Dec 13 2026).
-- A winery's request: a change to one page (`product_id` set) or new pages for more wines.
CREATE TABLE IF NOT EXISTS change_requests (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  product_id  uuid REFERENCES products(id) ON DELETE CASCADE,
  user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  kind        text NOT NULL CHECK (kind IN ('change', 'new_pages')),
  message     text NOT NULL,
  status      text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'working', 'done')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  done_at     timestamptz
);
CREATE INDEX IF NOT EXISTS change_requests_company_idx ON change_requests (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS change_requests_product_idx ON change_requests (product_id, created_at DESC);

-- Registration per Jens's "Client Portal registration flow" doc: the marketing officer's phone, and which
-- version of the Terms of use and Privacy policy each person agreed to, and when.
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_version text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;
-- Free kit requests ask for the winery's website, so B&M can build the free page from it.
ALTER TABLE starter_kit_requests ADD COLUMN IF NOT EXISTS website text;

-- Every Stripe Checkout opened for page fees, and the fees it covers. A fee can be in several checkouts
-- (a second tab, a retry), so a payment is matched to its fees here, never only by the latest checkout.
CREATE TABLE IF NOT EXISTS page_fee_checkouts (
  stripe_session_id text NOT NULL,
  fee_id            uuid NOT NULL REFERENCES page_fees(id) ON DELETE CASCADE,
  created_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (stripe_session_id, fee_id)
);
CREATE INDEX IF NOT EXISTS page_fee_checkouts_fee_idx ON page_fee_checkouts (fee_id);
INSERT INTO page_fee_checkouts (stripe_session_id, fee_id)
  SELECT stripe_session_id, id FROM page_fees WHERE stripe_session_id IS NOT NULL
  ON CONFLICT DO NOTHING;

-- A winery's own look (colours, fonts, heading and button style, logo), read from its own website when
-- B&M staff build its pages, for the "Their own look" page style (src/lib/brand-kit.ts). Each page built
-- in that style gets its own copy in products.content (theme.brand), so changing this changes no page.
ALTER TABLE companies ADD COLUMN IF NOT EXISTS brand_kit jsonb;
