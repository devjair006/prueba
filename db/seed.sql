-- Optional SQL seed alternative (Prisma seed is canonical)
-- Users demo password: Password123! (hash generated in prisma/seed.ts)

INSERT INTO clients (id, name, description)
VALUES ('11111111-1111-1111-1111-111111111111', 'Acme Corp', 'Cliente enterprise demo')
ON CONFLICT (id) DO NOTHING;
