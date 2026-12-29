ALTER TABLE attendance ADD COLUMN opening_id INTEGER REFERENCES reports(id);

-- Closing finance is attached to the permanent opening report id. Existing
-- reports and orders remain immutable when rates or labels change.
CREATE TABLE IF NOT EXISTS shift_finance(opening_id INTEGER PRIMARY KEY REFERENCES reports(id),branch TEXT NOT NULL,opening_cash INTEGER NOT NULL DEFAULT 0,change_source TEXT NOT NULL DEFAULT '',actual_cash INTEGER,next_change INTEGER,summary TEXT,status TEXT NOT NULL DEFAULT 'Buka',closed_at INTEGER,reviewer TEXT,reviewed_at INTEGER,variance_note TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS salary_rates(branch TEXT PRIMARY KEY,single INTEGER NOT NULL,two INTEGER NOT NULL,updated INTEGER NOT NULL DEFAULT(unixepoch()),author TEXT NOT NULL DEFAULT 'Sistem');
INSERT OR IGNORE INTO salary_rates(branch,single,two) VALUES('aphen',100000,50000),('kuta-padang',90000,50000);
CREATE TABLE IF NOT EXISTS salary_preferences(opening_id INTEGER NOT NULL REFERENCES reports(id),email TEXT NOT NULL REFERENCES users(email),choice TEXT NOT NULL CHECK(choice IN ('Ambil','Simpan')),created INTEGER NOT NULL DEFAULT(unixepoch()),PRIMARY KEY(opening_id,email));
CREATE TABLE IF NOT EXISTS salary_entries(opening_id INTEGER NOT NULL REFERENCES reports(id),email TEXT NOT NULL REFERENCES users(email),branch TEXT NOT NULL,amount INTEGER NOT NULL,choice TEXT NOT NULL,paid INTEGER NOT NULL DEFAULT 0,source TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'Menunggu pemeriksaan',created INTEGER NOT NULL DEFAULT(unixepoch()),PRIMARY KEY(opening_id,email));
CREATE TABLE IF NOT EXISTS salary_payouts(id TEXT PRIMARY KEY,opening_id INTEGER NOT NULL REFERENCES reports(id),email TEXT NOT NULL REFERENCES users(email),branch TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),source TEXT NOT NULL,paid_opening_id INTEGER REFERENCES reports(id),author TEXT NOT NULL,created INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE TABLE IF NOT EXISTS daily_expenses(id TEXT PRIMARY KEY,branch TEXT NOT NULL,opening_id INTEGER NOT NULL REFERENCES reports(id),name TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),source TEXT NOT NULL CHECK(source IN ('Kas','Lainnya')),note TEXT NOT NULL DEFAULT '',author TEXT NOT NULL,created INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE TABLE IF NOT EXISTS attendance_photos(attendance_id INTEGER NOT NULL REFERENCES attendance(id),kind TEXT NOT NULL CHECK(kind IN ('Masuk','Pulang')),photo TEXT NOT NULL,PRIMARY KEY(attendance_id,kind));
CREATE TABLE IF NOT EXISTS team_notifications(id INTEGER PRIMARY KEY,recipient TEXT NOT NULL REFERENCES users(email),branch TEXT NOT NULL,opening_id INTEGER NOT NULL REFERENCES reports(id),kind TEXT NOT NULL,created INTEGER NOT NULL DEFAULT(unixepoch()),read_at INTEGER,UNIQUE(recipient,opening_id,kind));
CREATE INDEX IF NOT EXISTS finance_branch_time ON shift_finance(branch,closed_at);
CREATE INDEX IF NOT EXISTS expenses_by_shift ON daily_expenses(opening_id);
CREATE INDEX IF NOT EXISTS salary_by_worker ON salary_entries(email,created);
CREATE TRIGGER IF NOT EXISTS salary_balance_guard BEFORE INSERT ON salary_payouts BEGIN
 SELECT CASE WHEN NEW.amount > coalesce((SELECT s.amount-s.paid-(SELECT coalesce(sum(p.amount),0) FROM salary_payouts p WHERE p.opening_id=s.opening_id AND p.email=s.email) FROM salary_entries s WHERE s.opening_id=NEW.opening_id AND s.email=NEW.email),0) THEN RAISE(ABORT,'Saldo gaji tidak cukup') END;
END;
CREATE TRIGGER IF NOT EXISTS salary_post_close AFTER INSERT ON salary_payouts
WHEN NEW.source='Kas' AND NEW.paid_opening_id IS NOT NULL AND (SELECT status FROM shift_finance WHERE opening_id=NEW.paid_opening_id)<>'Buka'
BEGIN
 SELECT CASE WHEN coalesce((SELECT json_extract(summary,'$.deposit') FROM shift_finance WHERE opening_id=NEW.paid_opening_id),0)<NEW.amount THEN RAISE(ABORT,'Setoran kas tidak cukup') END;
 UPDATE shift_finance SET summary=json_set(summary,'$.deposit',json_extract(summary,'$.deposit')-NEW.amount,'$.postCloseSalaryCash',coalesce(json_extract(summary,'$.postCloseSalaryCash'),0)+NEW.amount) WHERE opening_id=NEW.paid_opening_id;
END;

-- IDs and legacy stock keys never change when a manager corrects a label.
CREATE TABLE IF NOT EXISTS branch_settings(id TEXT PRIMARY KEY REFERENCES carts(branch),name TEXT NOT NULL,location TEXT NOT NULL DEFAULT '',phone TEXT NOT NULL DEFAULT '',active INTEGER NOT NULL DEFAULT 1);
INSERT OR IGNORE INTO branch_settings(id,name,location,phone) VALUES
 ('aphen','Gerobak Alphen','Jl. Alue Penyareung, Simpang Alphen, depan Masjid Nurul Hidayah Guno Kleng','6282247878070'),
 ('kuta-padang','Gerobak Kuta Padang','Jl. Iskandar Muda, Kuta Padang, Meulaboh, Aceh Barat 23611','6285191156592');
CREATE TABLE IF NOT EXISTS stock_items(id TEXT PRIMARY KEY,legacy_key TEXT NOT NULL UNIQUE,name TEXT NOT NULL,group_name TEXT NOT NULL,unit TEXT NOT NULL,input_type TEXT NOT NULL CHECK(input_type IN ('number','status','condition')),image TEXT NOT NULL DEFAULT '',image_data TEXT,active INTEGER NOT NULL DEFAULT 1,created INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE TABLE IF NOT EXISTS branch_stock_items(branch TEXT NOT NULL REFERENCES carts(branch),item_id TEXT NOT NULL REFERENCES stock_items(id),active INTEGER NOT NULL DEFAULT 1,target INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(branch,item_id));
CREATE INDEX IF NOT EXISTS stock_items_group ON stock_items(group_name,active);
CREATE TABLE IF NOT EXISTS setting_audit(id INTEGER PRIMARY KEY,actor TEXT NOT NULL,entity TEXT NOT NULL,entity_id TEXT NOT NULL,before TEXT,after TEXT,created INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE TABLE IF NOT EXISTS finance_corrections(id INTEGER PRIMARY KEY,opening_id INTEGER NOT NULL REFERENCES reports(id),actor TEXT NOT NULL,reason TEXT NOT NULL,before TEXT NOT NULL,after TEXT NOT NULL,created INTEGER NOT NULL DEFAULT(unixepoch()));

