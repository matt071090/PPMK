-- 3.8 BOM Mapping (UDO STEM_BOMMAP), header @STEM_BOMMAPPINGH. UDF = kolom U_ bawaan UDO, label dari CUFD.
SELECT
  H."DocEntry"                                    AS "DocEntry"
, H."DocNum"                                      AS "Doc No."
, CASE WHEN H."Canceled" = 'Y' THEN 'Canceled' WHEN H."Status" = 'C' THEN 'Closed' ELSE 'Open' END AS "Doc Status"
, CASE WHEN EXISTS (SELECT 1 FROM OITT O WHERE O."Code" = H."U_Code") THEN 'Ada' ELSE 'Tidak ada' END AS "BOM di OITT"
, CASE WHEN EXISTS (SELECT 1 FROM OITT O WHERE O."Code" = H."U_Code" AND O."U_STEM_BOMMappNum" = TO_VARCHAR(H."DocNum")) THEN 'Y' ELSE 'N' END AS "Terhubung ke BOM"
/*@udf-cols @STEM_BOMMAPPINGH H*/
FROM "@STEM_BOMMAPPINGH" H
/*@udf-joins @STEM_BOMMAPPINGH H*/
ORDER BY H."DocEntry"
