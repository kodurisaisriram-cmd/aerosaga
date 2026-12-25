-- Initialize aerosaga database alongside temporal
SELECT 'CREATE DATABASE aerosaga'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'aerosaga')\gexec
