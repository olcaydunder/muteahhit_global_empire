-- A5: tesis otomasyonu — eksik girdiyi pazardan otomatik al, ürünü otomatik sat
ALTER TABLE facilities ADD COLUMN auto_buy boolean NOT NULL DEFAULT false;
ALTER TABLE facilities ADD COLUMN auto_sell boolean NOT NULL DEFAULT false;
