-- 2.13.2 Export Asset Master Data: field layar Asset Master Data (General, Purchasing, Sales, Inventory, Fixed Assets) per aset.
-- Satu baris per aset: depreciation area digabung (ITM7, semua tahun), distribution rule = baris pertama ITM6.
SELECT I."ItemCode", I."ItemName",
       I."PrchseItem", I."SellItem", 'Fixed Assets' AS "ItemType", G."ItmsGrpNam",
       I."BuyUnitMsr", I."BLength1", I."BWidth1", I."BHeight1", I."BVolume", I."BWeight1",
       I."VatGourpSa", I."SalUnitMsr", I."SLength1", I."SWidth1", I."SHeight1", I."SVolume", I."SWeight1",
       I."InvntryUom",
       I."AssetClass", I."InventryNo", I."AssetSerNo", L."Location", TO_VARCHAR(I."CapDate", 'YYYY-MM-DD') AS "CapDate",
       (SELECT STRING_AGG("DprArea", ', ') FROM (SELECT DISTINCT "DprArea" FROM ITM7 WHERE "ItemCode" = I."ItemCode")) AS "DprArea",
       TO_VARCHAR(R."ValidFrom", 'YYYY-MM-DD') AS "ValidFrom", TO_VARCHAR(R."ValidTo", 'YYYY-MM-DD') AS "ValidTo", R."OcrCode"
FROM OITM I
LEFT JOIN OITB G ON G."ItmsGrpCod" = I."ItmsGrpCod"
LEFT JOIN OLCT L ON L."Code" = I."Location"
LEFT JOIN ITM6 R ON R."ItemCode" = I."ItemCode" AND R."LineNum" = (SELECT MIN("LineNum") FROM ITM6 WHERE "ItemCode" = I."ItemCode")
WHERE I."ItemType" = 'F'
ORDER BY I."AssetClass", I."ItemCode"
