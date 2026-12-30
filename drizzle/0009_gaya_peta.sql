-- Gaya bawaan peta berganti dari polos ke berwarna. Yang memakai gaya lain tidak diubah.
UPDATE "config_versions" SET "data" = jsonb_set("data", '{map,styleUrl}', '"https://tiles.openfreemap.org/styles/bright"') WHERE "data"->'map'->>'styleUrl' = 'https://tiles.openfreemap.org/styles/positron';
