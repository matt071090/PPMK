-- 3.7 Bill of Material (Production > Bill of Materials), header OITT. Semua UDF OITT otomatis lewat penanda @udf-cols.
-- Status mapping: UDF U_STEM_BOMMappNum menunjuk DocNum header BOM Mapping (@STEM_BOMMAPPINGH).
SELECT
  T0."Code"                                       AS "BOM Code"
, IFNULL(I."ItemName", T0."Name")                 AS "Item Name"
, CASE T0."TreeType" WHEN 'P' THEN 'Production' WHEN 'S' THEN 'Sales' WHEN 'A' THEN 'Assembly'
                     WHEN 'T' THEN 'Template' ELSE IFNULL(T0."TreeType", '') END AS "BOM Type"
, T0."Qauntity"                                   AS "Quantity"
, IFNULL(T0."ToWH", '')                           AS "Whse for Finished Product"
, IFNULL(T0."PriceList", 0)                       AS "Price List"
, IFNULL(T0."Project", '')                        AS "Project"
, IFNULL(T0."OcrCode", '')                       AS "Distribution Rule 1"
, IFNULL(T0."OcrCode2", '')                      AS "Distribution Rule 2"
, IFNULL(T0."OcrCode3", '')                      AS "Distribution Rule 3"
, IFNULL(T0."OcrCode4", '')                      AS "Distribution Rule 4"
, IFNULL(T0."OcrCode5", '')                      AS "Distribution Rule 5"
, IFNULL(TO_VARCHAR(T0."CreateDate", 'YYYY-MM-DD'), '') AS "Created"
, IFNULL(TO_VARCHAR(T0."UpdateDate", 'YYYY-MM-DD'), '') AS "Updated"
, CASE WHEN I."ItemCode" IS NULL THEN 'N' ELSE 'Y' END AS "Item Exists"
, CASE WHEN I."frozenFor" = 'Y' THEN 'Y' ELSE 'N' END  AS "Item Inactive"
, IFNULL(TO_VARCHAR(M."DocNum"), '')              AS "Mapping Doc No."
, CASE WHEN M."DocEntry" IS NOT NULL THEN 'Ada'
       WHEN IFNULL(T0."U_STEM_BOMMappNum", '') <> '' THEN 'Nomor tidak ditemukan'
       ELSE 'Belum ada' END                       AS "Mapping Status"
/*@udf-cols OITT T0*/
FROM OITT T0
LEFT JOIN OITM I ON I."ItemCode" = T0."Code"
LEFT JOIN "@STEM_BOMMAPPINGH" M ON TO_VARCHAR(M."DocNum") = T0."U_STEM_BOMMappNum" AND M."U_Code" = T0."Code"
/*@udf-joins OITT T0*/
ORDER BY T0."Code"
