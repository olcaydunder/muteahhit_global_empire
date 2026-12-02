-- Canlı dünya: etiketli NPC şirketler ve dünya haber akışı. Yalnız ekleme.
ALTER TABLE accounts ADD COLUMN is_npc boolean NOT NULL DEFAULT false;
ALTER TABLE companies ADD COLUMN is_npc boolean NOT NULL DEFAULT false;

CREATE TABLE npc_state (
  company_id uuid PRIMARY KEY REFERENCES companies(id),
  profile text NOT NULL,
  next_act_at timestamptz NOT NULL,
  actions int NOT NULL DEFAULT 0,
  last_action text,
  last_fund_day int NOT NULL DEFAULT -1,
  injected bigint NOT NULL DEFAULT 0, -- sistemin verdiği toplam sermaye desteği (kuruş)
  swept bigint NOT NULL DEFAULT 0     -- tavan aşımı nedeniyle sistemden çekilen toplam (kuruş)
);
CREATE INDEX npc_state_due ON npc_state(next_act_at);

CREATE TABLE world_events (
  id bigserial PRIMARY KEY,
  world_id text NOT NULL REFERENCES worlds(id),
  company_id uuid NOT NULL REFERENCES companies(id),
  kind text NOT NULL,
  text text NOT NULL,
  at timestamptz NOT NULL
);
CREATE INDEX world_events_at ON world_events(world_id, id DESC);
