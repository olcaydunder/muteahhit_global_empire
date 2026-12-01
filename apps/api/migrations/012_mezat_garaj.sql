-- Faz 2: araçlar (garaj, kiralama, hasarlı araç pazarı) ve mezat (açık artırma)
CREATE TABLE vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  model_id text NOT NULL,
  plate text NOT NULL,
  bought_day int NOT NULL,
  age_days_at_buy int NOT NULL DEFAULT 0,
  km int NOT NULL DEFAULT 0,
  condition numeric NOT NULL DEFAULT 1 CHECK (condition BETWEEN 0 AND 1),
  damage numeric NOT NULL DEFAULT 0 CHECK (damage BETWEEN 0 AND 1),
  damage_kind text,
  book_value bigint NOT NULL CHECK (book_value >= 0),
  status text NOT NULL DEFAULT 'idle' CHECK (status IN ('idle','rented','repair','auction','sold')),
  kasko boolean NOT NULL DEFAULT false,
  rent_from_day int,
  last_rent_day int,
  repair_until timestamptz,
  rent_income bigint NOT NULL DEFAULT 0,
  sold_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX vehicles_company ON vehicles(company_id) WHERE status <> 'sold';
CREATE TABLE damaged_sold (day int NOT NULL, slot int NOT NULL, company_id uuid NOT NULL REFERENCES companies(id), PRIMARY KEY (day, slot));

CREATE TABLE auctions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_company_id uuid NOT NULL REFERENCES companies(id),
  item_type text NOT NULL CHECK (item_type IN ('goods','parcel','project','vehicle')),
  item_ref text NOT NULL,
  qty numeric,
  title text NOT NULL,
  detail text,
  book_value bigint NOT NULL DEFAULT 0,
  market_price bigint NOT NULL DEFAULT 0,
  start_price bigint NOT NULL CHECK (start_price > 0),
  buy_now bigint CHECK (buy_now IS NULL OR buy_now > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','sold','expired','cancelled','failed')),
  ends_at timestamptz NOT NULL,
  highest_bid bigint,
  highest_bidder uuid REFERENCES companies(id),
  bid_count int NOT NULL DEFAULT 0,
  final_price bigint,
  buyer_company_id uuid REFERENCES companies(id),
  fail_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);
CREATE INDEX auctions_active ON auctions(ends_at) WHERE status = 'active';
CREATE UNIQUE INDEX auctions_one_item ON auctions(item_type, item_ref) WHERE status = 'active' AND item_type <> 'goods';
CREATE TABLE auction_bids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auction_id uuid NOT NULL REFERENCES auctions(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  amount bigint NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'leading' CHECK (status IN ('leading','outbid','won','refunded')),
  at timestamptz NOT NULL
);
CREATE INDEX auction_bids_auction ON auction_bids(auction_id, amount DESC);
