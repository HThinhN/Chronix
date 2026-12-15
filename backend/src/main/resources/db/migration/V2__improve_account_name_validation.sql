-- Match JavaScript trim(), including non-breaking spaces and the byte order mark.
CREATE FUNCTION account_name_key(raw_name text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
    SELECT lower(normalize(btrim(raw_name,
        U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'
    ), NFC))
$$;

-- Validate existing rows before retiring the old index. Never rewrite names.
ALTER TABLE accounts ADD CONSTRAINT account_name_not_blank
    CHECK (account_name_key(name) <> '');
CREATE UNIQUE INDEX reserved_name_v2 ON accounts (account_name_key(name));
DROP INDEX reserved_name;
ALTER INDEX reserved_name_v2 RENAME TO reserved_name;
