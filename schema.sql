CREATE TABLE users(email TEXT PRIMARY KEY,name TEXT,branch TEXT,salt TEXT,digest TEXT,initial INTEGER DEFAULT 1);
CREATE TABLE sessions(token TEXT PRIMARY KEY,email TEXT,expires INTEGER);
CREATE TABLE limits(id TEXT PRIMARY KEY,n INTEGER);
CREATE TABLE carts(branch TEXT PRIMARY KEY,opened INTEGER DEFAULT 1);
INSERT INTO carts(branch) VALUES('aphen'),('kuta-padang');
CREATE TABLE reports(id INTEGER PRIMARY KEY,branch TEXT,author TEXT,kind TEXT,stock TEXT,created INTEGER DEFAULT(unixepoch()));
ALTER TABLE reports ADD COLUMN detail TEXT;
CREATE TABLE attendance(id INTEGER PRIMARY KEY,email TEXT,branch TEXT,arrived INTEGER DEFAULT(unixepoch()),departed INTEGER);
CREATE UNIQUE INDEX active_shift ON attendance(email) WHERE departed IS NULL;
CREATE TABLE orders(id INTEGER PRIMARY KEY,ticket TEXT UNIQUE,branch TEXT,source TEXT,customer TEXT,phone TEXT,address TEXT,service TEXT,items TEXT,total INTEGER,state TEXT,created INTEGER DEFAULT(unixepoch()));
CREATE TABLE IF NOT EXISTS push_keys(id INTEGER PRIMARY KEY CHECK(id=1),private_key TEXT NOT NULL,public_key TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS push_devices(endpoint TEXT PRIMARY KEY,session TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS orders_web_id ON orders(source,id);
ALTER TABLE orders ADD COLUMN tracking TEXT;
ALTER TABLE orders ADD COLUMN fee INTEGER;
ALTER TABLE orders ADD COLUMN method TEXT;
ALTER TABLE orders ADD COLUMN reported INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN paid INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN received INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN note TEXT DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS orders_tracking ON orders(tracking);
ALTER TABLE orders ADD COLUMN proof TEXT;
ALTER TABLE orders ADD COLUMN proof_ref TEXT;
ALTER TABLE orders ADD COLUMN pay_code INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN notify_endpoint TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS open_qr_amount ON orders(total+fee+pay_code) WHERE pay_code>0 AND state NOT IN ('Batal','Selesai');
CREATE TABLE IF NOT EXISTS delivery_alerts(id INTEGER PRIMARY KEY, device TEXT NOT NULL, ticket INTEGER NOT NULL, stage TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS delivery_by_device ON delivery_alerts(device,id);
CREATE INDEX IF NOT EXISTS delivery_by_time ON delivery_alerts(created);
CREATE TABLE IF NOT EXISTS reviews(ticket INTEGER PRIMARY KEY REFERENCES orders(id), branch TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), comment TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE INDEX IF NOT EXISTS reviews_branch ON reviews(branch,created);
CREATE TABLE IF NOT EXISTS schedules(branch TEXT PRIMARY KEY REFERENCES carts(branch), opens TEXT NOT NULL, closes TEXT NOT NULL, author TEXT NOT NULL, updated INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE TABLE IF NOT EXISTS purchases(id INTEGER PRIMARY KEY, branch TEXT NOT NULL REFERENCES carts(branch), item TEXT NOT NULL, qty TEXT NOT NULL, note TEXT NOT NULL, author TEXT NOT NULL, created INTEGER NOT NULL DEFAULT(unixepoch()), state TEXT NOT NULL DEFAULT 'Diminta', cost INTEGER, buyer TEXT, purchased INTEGER, receiver TEXT, received INTEGER);
CREATE UNIQUE INDEX IF NOT EXISTS pending_purchase ON purchases(branch,item COLLATE NOCASE) WHERE state IN ('Diminta','Dibeli');
CREATE INDEX IF NOT EXISTS purchase_history ON purchases(branch,created);
CREATE INDEX IF NOT EXISTS orders_sale_date ON orders(state,created);

-- Inventory migration
CREATE TABLE IF NOT EXISTS inventory_targets(
  branch TEXT NOT NULL REFERENCES carts(branch),
  item TEXT NOT NULL,
  target INTEGER NOT NULL CHECK(target BETWEEN 1 AND 999999),
  PRIMARY KEY(branch,item)
);
INSERT OR IGNORE INTO inventory_targets(branch,item,target) VALUES
  ('kuta-padang','Roti · Burger',10),
  ('kuta-padang','Roti · Bandung',10),
  ('kuta-padang','Roti · Classic',2);
ALTER TABLE orders ADD COLUMN opening_id INTEGER REFERENCES reports(id);
ALTER TABLE orders ADD COLUMN stock_use TEXT;
CREATE INDEX IF NOT EXISTS orders_opening ON orders(opening_id);
CREATE INDEX IF NOT EXISTS reports_by_shift ON reports(branch,kind,id);
CREATE TABLE IF NOT EXISTS stock_receipts(purchase_id INTEGER PRIMARY KEY REFERENCES purchases(id),opening_id INTEGER REFERENCES reports(id),item TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>0));
CREATE TABLE IF NOT EXISTS inventory_adjustments(id TEXT PRIMARY KEY,branch TEXT NOT NULL,opening_id INTEGER NOT NULL REFERENCES reports(id),item TEXT NOT NULL,delta INTEGER NOT NULL,author TEXT NOT NULL,created INTEGER NOT NULL DEFAULT(unixepoch()));

-- Online requests reserve available units. Only paid sales consume physical units.
CREATE VIEW IF NOT EXISTS inventory_balance AS
SELECT r.branch,r.id AS opening_id,json_extract(entry.value,'$[0]') AS item,
  CAST(json_extract(entry.value,'$[1]') AS INTEGER) + coalesce((SELECT sum(quantity) FROM stock_receipts WHERE opening_id=r.id AND item=json_extract(entry.value,'$[0]')),0) + coalesce((SELECT sum(delta) FROM inventory_adjustments WHERE opening_id=r.id AND item=json_extract(entry.value,'$[0]')),0) -
    coalesce(sum(json_extract(o.stock_use,'$.'||json_extract(entry.value,'$[0]'))),0) AS remaining,
  CAST(json_extract(entry.value,'$[1]') AS INTEGER) + coalesce((SELECT sum(quantity) FROM stock_receipts WHERE opening_id=r.id AND item=json_extract(entry.value,'$[0]')),0) + coalesce((SELECT sum(delta) FROM inventory_adjustments WHERE opening_id=r.id AND item=json_extract(entry.value,'$[0]')),0) -
    coalesce(sum(json_extract(o.stock_use,'$.'||json_extract(entry.value,'$[0]'))) FILTER (WHERE o.paid=1),0) AS physical
FROM carts c
JOIN reports r ON r.id=(SELECT max(id) FROM reports WHERE branch=c.branch AND kind='Buka')
JOIN json_each(r.stock) entry
LEFT JOIN orders o ON o.opening_id=r.id AND o.state<>'Batal'
WHERE json_extract(entry.value,'$[0]') NOT LIKE 'Pemeriksaan · %'
GROUP BY r.id,entry.key;

CREATE VIEW IF NOT EXISTS stock_shortfalls AS
SELECT b.branch,b.opening_id,b.item,
  replace(replace(b.item,'Protein · ',''),' · ',' ') AS label,
  coalesce(t.target,1) AS shortage
FROM inventory_balance b
LEFT JOIN inventory_targets t ON t.branch=b.branch AND t.item=b.item
WHERE b.physical<=0;

CREATE TRIGGER IF NOT EXISTS replenish_pos AFTER INSERT ON orders
WHEN NEW.paid=1 AND NEW.opening_id IS NOT NULL
BEGIN
  INSERT INTO purchases(branch,item,qty,note,author)
  SELECT branch,label,shortage,'Di bawah batas aman setelah penjualan','Sistem' FROM stock_shortfalls
  WHERE opening_id=NEW.opening_id AND json_extract(NEW.stock_use,'$.'||item)>0
  ON CONFLICT DO UPDATE SET qty=excluded.qty WHERE purchases.state='Diminta';
END;
CREATE TRIGGER IF NOT EXISTS replenish_web AFTER UPDATE OF paid ON orders
WHEN OLD.paid=0 AND NEW.paid=1 AND NEW.opening_id IS NOT NULL
BEGIN
  INSERT INTO purchases(branch,item,qty,note,author)
  SELECT branch,label,shortage,'Di bawah batas aman setelah penjualan','Sistem' FROM stock_shortfalls
  WHERE opening_id=NEW.opening_id AND json_extract(NEW.stock_use,'$.'||item)>0
  ON CONFLICT DO UPDATE SET qty=excluded.qty WHERE purchases.state='Diminta';
END;
