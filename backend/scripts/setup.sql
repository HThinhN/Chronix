\set ON_ERROR_STOP on
-- Run with psql as a local administrator. Leave existing passwords and owners intact.
SELECT 'CREATE ROLE chronix_dev_app LOGIN' WHERE NOT EXISTS
    (SELECT FROM pg_roles WHERE rolname = 'chronix_dev_app') \gexec
SELECT 'CREATE ROLE chronix_app LOGIN' WHERE NOT EXISTS
    (SELECT FROM pg_roles WHERE rolname = 'chronix_app') \gexec
SELECT 'CREATE ROLE chronix_test_app LOGIN' WHERE NOT EXISTS
    (SELECT FROM pg_roles WHERE rolname = 'chronix_test_app') \gexec
SELECT 'CREATE DATABASE chronix_dev OWNER chronix_dev_app' WHERE NOT EXISTS
    (SELECT FROM pg_database WHERE datname = 'chronix_dev') \gexec
SELECT 'CREATE DATABASE chronix OWNER chronix_app' WHERE NOT EXISTS
    (SELECT FROM pg_database WHERE datname = 'chronix') \gexec
SELECT 'CREATE DATABASE chronix_test OWNER chronix_test_app' WHERE NOT EXISTS
    (SELECT FROM pg_database WHERE datname = 'chronix_test') \gexec
SELECT datname, pg_get_userbyid(datdba) AS owner, pg_encoding_to_char(encoding) AS encoding
FROM pg_database WHERE datname IN ('chronix','chronix_dev','chronix_test');
