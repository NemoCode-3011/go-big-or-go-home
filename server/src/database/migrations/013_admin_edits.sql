-- Once the staff edits an imported product, re-running the importer leaves it alone
ALTER TABLE products ADD COLUMN edited_in_admin BOOLEAN NOT NULL DEFAULT false;