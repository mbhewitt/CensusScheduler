-- Editable help (#440 addendum): the built-in help text a saved version was
-- written against. NULL = not a help section, or saved before this was kept.
-- When a release ships different built-in text, /help-editing lists the
-- section with both texts; the published words stay live until someone acts.
ALTER TABLE op_content
  ADD COLUMN IF NOT EXISTS base_html MEDIUMTEXT NULL AFTER html;
