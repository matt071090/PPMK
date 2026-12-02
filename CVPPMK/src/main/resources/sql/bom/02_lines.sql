-- 3.7 Bill of Material, baris komponen ITT1 (+ nama item). Dikelompokkan di browser per "BOM Code".
SELECT
  L."Father"                                      AS "BOM Code"
, L."VisOrder"                                    AS "No."
, CASE L."Type" WHEN 4 THEN 'Item' WHEN 290 THEN 'Resource' WHEN -18 THEN 'Text' ELSE TO_VARCHAR(L."Type") END AS "Component Type"
, IFNULL(L."Code", '')                            AS "Component"
, IFNULL(I."ItemName", '')                        AS "Description"
, L."Quantity"                                    AS "Quantity"
, IFNULL(L."Uom", '')                             AS "UoM"
, IFNULL(L."Warehouse", '')                       AS "Warehouse"
, CASE L."IssueMthd" WHEN 'B' THEN 'Backflush' WHEN 'M' THEN 'Manual' ELSE IFNULL(L."IssueMthd", '') END AS "Issue Method"
, L."Price"                                       AS "Price"
, IFNULL(L."Currency", '')                        AS "Currency"
, L."PriceList"                                      AS "Price List"
, IFNULL(L."OcrCode", '')                          AS "Distribution Rule 1"
, IFNULL(L."OcrCode2", '')                         AS "Distribution Rule 2"
, IFNULL(L."OcrCode3", '')                         AS "Distribution Rule 3"
, IFNULL(L."OcrCode4", '')                         AS "Distribution Rule 4"
, IFNULL(L."OcrCode5", '')                         AS "Distribution Rule 5"
, CASE WHEN L."Type" = 4 AND I."ItemCode" IS NULL THEN 'N' ELSE 'Y' END AS "Item Exists"
, CASE WHEN I."frozenFor" = 'Y' THEN 'Y' ELSE 'N' END AS "Item Inactive"
/*@udf-cols ITT1 L*/
FROM ITT1 L
LEFT JOIN OITM I ON I."ItemCode" = L."Code" AND L."Type" = 4
/*@udf-joins ITT1 L*/
ORDER BY L."Father", L."VisOrder"
