-- Setup D · Landed Cost -> LandedCostsCodes (template T21). OhType dipetakan ke enum Service Layer AllocationBy
-- (F = ab_CashValueBeforeCustoms, Q = ab_Quantity; terbukti dari LandedCostsCodes WBI_TEST, 2026-11-30).
-- OhType lain belum dicocokkan: AllocationBy dibiarkan kosong supaya tidak salah tebak, dan terlihat di kolom _AllocationType.
SELECT C."AlcCode" AS "_key", C."AlcCode" AS "Code", C."AlcName" AS "Name", C."LaCAllcAcc" AS "LandedCostsAllocationAccount",
       CASE C."OhType" WHEN 'F' THEN 'ab_CashValueBeforeCustoms' WHEN 'Q' THEN 'ab_Quantity' END AS "AllocationBy",
       C."OhType" AS "_AllocationType"
FROM OALC C
ORDER BY C."AlcCode"
