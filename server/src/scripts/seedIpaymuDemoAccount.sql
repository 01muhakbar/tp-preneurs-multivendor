-- ============================================================================
-- TP Preneurs — Idempotent Demo Buyer Account for iPaymu Verification Team
-- Login URL : https://tppreneurs.com/auth/login
-- Email     : demo.ipaymu@tppreneurs.com
-- Password  : IpaymuDemo#2026
-- Role      : customer (status = active, is_published = 1)
-- ============================================================================

INSERT INTO users (
  name,
  email,
  phone_number,
  password,
  role,
  status,
  is_published,
  created_at,
  updated_at
)
SELECT
  'Tim Verifikasi iPaymu (Demo)',
  'demo.ipaymu@tppreneurs.com',
  '081234567890',
  '$2b$10$ZZ5WzVYS1zXH2ZV6emcy9.HjYOgnAqMom62zDquv05.iU0aKjoola',
  'customer',
  'active',
  1,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM users WHERE email = 'demo.ipaymu@tppreneurs.com'
);

UPDATE users
SET
  name = 'Tim Verifikasi iPaymu (Demo)',
  phone_number = '081234567890',
  password = '$2b$10$ZZ5WzVYS1zXH2ZV6emcy9.HjYOgnAqMom62zDquv05.iU0aKjoola',
  role = 'customer',
  status = 'active',
  is_published = 1,
  updated_at = NOW()
WHERE email = 'demo.ipaymu@tppreneurs.com';

-- Pre-fill primary shipping address so checkout works immediately
INSERT INTO user_addresses (
  user_id,
  full_name,
  phone_number,
  province,
  city,
  district,
  postal_code,
  street_name,
  building,
  house_number,
  other_details,
  mark_as,
  is_primary,
  is_store,
  is_return,
  latitude,
  longitude,
  created_at,
  updated_at
)
SELECT
  u.id,
  'Tim Verifikasi iPaymu (Demo)',
  '081234567890',
  'Sulawesi Selatan',
  'Kota Makassar',
  'Rappocini',
  '90222',
  'Jl. Tamalate No.1, Bonto Makkio',
  'Kampus TP Preneurs',
  '1',
  'Akun demo pengujian transaksi tim verifikasi iPaymu',
  'OFFICE',
  1,
  0,
  0,
  -5.16840000,
  119.43520000,
  NOW(),
  NOW()
FROM users u
WHERE u.email = 'demo.ipaymu@tppreneurs.com'
  AND NOT EXISTS (
    SELECT 1 FROM user_addresses a WHERE a.user_id = u.id AND a.is_primary = 1
  );
