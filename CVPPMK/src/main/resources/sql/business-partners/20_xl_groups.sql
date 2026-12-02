-- 3.4 Excel BP Master Data, sheet "BP Group" (Administration > Setup > Business Partners > Customer Groups / Vendor Groups).
-- Satu baris per group: tipe, price list default, terkunci atau tidak, dan jumlah BP yang memakainya. UDF OCRG ditambahkan otomatis di akhir.
SELECT G."GroupCode" AS "Group Code", G."GroupName" AS "Group Name",
       CASE G."GroupType" WHEN 'C' THEN 'Customer' WHEN 'S' THEN 'Vendor' ELSE G."GroupType" END AS "Type",
       P."ListName" AS "Default Price List", G."Locked" AS "Locked",
       (SELECT COUNT(*) FROM OCRD C WHERE C."GroupCode" = G."GroupCode") AS "BP Count"
/*@udf-cols OCRG G*/
FROM OCRG G LEFT JOIN OPLN P ON P."ListNum" = G."PriceList"
/*@udf-joins OCRG G*/
ORDER BY G."GroupType", G."GroupCode"
