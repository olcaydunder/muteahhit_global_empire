-- Parsel üretici sürümü: v2 mahalle başına 80–200 parsel üretir. Eski (v1) üretilmiş ve hiç dokunulmamış mahalleler yeniden üretilir.
ALTER TABLE generated_mahalle ADD COLUMN version int NOT NULL DEFAULT 1;
