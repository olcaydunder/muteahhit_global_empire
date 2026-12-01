-- Görev defteri: eğitim zinciri + kariyer görevleri (1.200+)
CREATE TABLE quest_claims (
  company_id uuid NOT NULL REFERENCES companies(id),
  quest_id text NOT NULL,
  reward bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, quest_id)
);
