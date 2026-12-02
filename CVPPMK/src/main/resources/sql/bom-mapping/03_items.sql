-- Daftar item non asset yang aktif (untuk referensi kode komponen di Excel 1 sheet 3.7 dan 3.8).
SELECT
  I."ItemCode"                                    AS "ItemCode"
, I."ItemName"                                    AS "ItemName"
FROM OITM I
WHERE I."AssetItem" = 'N'
  AND I."frozenFor" = 'N'
ORDER BY I."ItemCode"
