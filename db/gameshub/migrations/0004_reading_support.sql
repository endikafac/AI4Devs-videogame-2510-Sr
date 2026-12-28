-- Reading comfort of a child (docs/specs/04-reading-support.md): a boolean presentation setting, never a diagnosis.
-- Mirrors players/{pid}.readingSupport of the Firestore backend. Null (the default) means off.
alter table gameshub.players add column if not exists reading_support boolean;
