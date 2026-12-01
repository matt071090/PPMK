-- Izin STANDAR SAP B1 (General Authorizations) disimpan di OUSR.ALLOWENCES: satu karakter per Permission ID (karakter[ID]),
-- level: 1 = Full, 2 = Read Only, 3 = No Authorization, 4 = Various, 6 = Undefined. Nama menu per ID tidak ada di database,
-- dipetakan di frontend dari Excel "Authorization SAP B1.xlsx" (static/data/permission-catalog.json).
-- Superuser otomatis Full semua, jadi hanya user non-superuser.
SELECT U."USER_CODE", TO_NVARCHAR(U."ALLOWENCES") AS "ALLOWENCES"
FROM OUSR U
WHERE U."SUPERUSER" = 'N' AND U."ALLOWENCES" IS NOT NULL
ORDER BY U."USER_CODE"
