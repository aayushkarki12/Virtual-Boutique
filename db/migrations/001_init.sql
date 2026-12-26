-- Money is stored in cents. Stock lives on variants (a colour or a size).

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  phone         text NOT NULL DEFAULT '',
  address       text NOT NULL DEFAULT '',
  city          text NOT NULL DEFAULT '',
  postcode      text NOT NULL DEFAULT '',
  country       text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Only a hash of each session token is stored.
CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

-- section decides which part of the 3D boutique a category is displayed in.
CREATE TABLE categories (
  id          serial PRIMARY KEY,
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  description text NOT NULL DEFAULT '',
  section     text NOT NULL CHECK (section IN ('handbags', 'jewellery', 'accessories')),
  position    integer NOT NULL DEFAULT 0
);

CREATE TABLE products (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             text NOT NULL UNIQUE,
  name             text NOT NULL,
  description      text NOT NULL DEFAULT '',
  material         text NOT NULL DEFAULT '',
  dimensions       text NOT NULL DEFAULT '',
  category_id      integer NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  price_cents      integer NOT NULL CHECK (price_cents > 0),
  compare_at_cents integer CHECK (compare_at_cents > price_cents),
  is_featured      boolean NOT NULL DEFAULT false,
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_category_idx ON products (category_id);

-- The first image is the cut-out that stands on the shelf.
CREATE TABLE product_images (
  id         serial PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url        text NOT NULL,
  position   integer NOT NULL DEFAULT 0
);
CREATE INDEX product_images_product_idx ON product_images (product_id, position);

CREATE TABLE product_variants (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name       text NOT NULL,
  swatch     text,
  image      text,
  stock      integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  position   integer NOT NULL DEFAULT 0,
  UNIQUE (product_id, name)
);

CREATE TABLE images (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type text NOT NULL,
  data         bytea NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE discounts (
  code           text PRIMARY KEY CHECK (code = upper(code)),
  percent        integer NOT NULL CHECK (percent BETWEEN 1 AND 90),
  min_cents      integer NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true
);

-- A cart belongs to a signed-in user, or to a guest through a cookie.
CREATE TABLE carts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  discount_code text REFERENCES discounts(code) ON DELETE SET NULL,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cart_items (
  cart_id    uuid NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity   integer NOT NULL CHECK (quantity > 0),
  added_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cart_id, variant_id)
);

CREATE TABLE wishlist_items (
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id)
);

-- awaiting_payment: stock is held while the card payment completes.
-- confirmed: paid by card, or accepted for cash on delivery (see paid_at).
CREATE TABLE orders (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL REFERENCES users(id),
  cart_id           uuid REFERENCES carts(id) ON DELETE SET NULL,
  email             text NOT NULL,
  name              text NOT NULL,
  phone             text NOT NULL,
  address           text NOT NULL,
  city              text NOT NULL,
  postcode          text NOT NULL DEFAULT '',
  country           text NOT NULL,
  subtotal_cents    integer NOT NULL,
  discount_cents    integer NOT NULL DEFAULT 0,
  discount_code     text,
  total_cents       integer NOT NULL CHECK (total_cents >= 0),
  payment_method    text NOT NULL CHECK (payment_method IN ('card', 'cash_on_delivery')),
  status            text NOT NULL DEFAULT 'awaiting_payment'
                    CHECK (status IN ('awaiting_payment', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  payment_intent_id text UNIQUE,
  card_brand        text,
  card_last4        text,
  paid_at           timestamptz,
  refunded_at       timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_user_idx ON orders (user_id, created_at DESC);
CREATE INDEX orders_status_idx ON orders (status, created_at);

-- Name, variant, image and price are copied so receipts never change.
CREATE TABLE order_items (
  id           serial PRIMARY KEY,
  order_id     uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   uuid REFERENCES products(id) ON DELETE SET NULL,
  variant_id   uuid REFERENCES product_variants(id) ON DELETE SET NULL,
  name         text NOT NULL,
  variant_name text NOT NULL,
  image        text NOT NULL,
  unit_cents   integer NOT NULL,
  quantity     integer NOT NULL CHECK (quantity > 0)
);
CREATE INDEX order_items_order_idx ON order_items (order_id);

CREATE TABLE order_events (
  id         serial PRIMARY KEY,
  order_id   uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status     text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_events_order_idx ON order_events (order_id);
