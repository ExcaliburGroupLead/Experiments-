-- A promotion and its recovery copy must commit together. Preserve the exact
-- existing payload, including whitespace, rather than re-encoding it in JS.
CREATE TABLE IF NOT EXISTS summit_archive (
  owner TEXT PRIMARY KEY NOT NULL REFERENCES summit_records(owner) ON DELETE CASCADE,
  version INTEGER NOT NULL CHECK (version > 0),
  payload TEXT NOT NULL
);

CREATE TRIGGER IF NOT EXISTS summit_archive_before_v4
BEFORE UPDATE OF payload ON summit_records
WHEN json_extract(OLD.payload, '$.version') = 3 AND json_extract(NEW.payload, '$.version') = 4
BEGIN
  INSERT INTO summit_archive(owner, version, payload) VALUES (OLD.owner, OLD.version, OLD.payload);
END;

-- Also protect the record if the older worker is briefly active during rollout.
CREATE TRIGGER IF NOT EXISTS summit_no_downgrade
BEFORE UPDATE OF payload ON summit_records
WHEN json_extract(OLD.payload, '$.version') = 4 AND json_extract(NEW.payload, '$.version') IS NOT 4
BEGIN
  SELECT RAISE(ABORT, 'Summit reader upgrade required');
END;
