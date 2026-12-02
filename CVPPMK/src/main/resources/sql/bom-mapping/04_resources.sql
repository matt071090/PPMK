-- Resource master (ORSC) yang aktif, untuk dropdown kode komponen bertipe Resource di Excel 1 sheet 3.7 dan 3.8.
SELECT
  R."ResCode"                                     AS "ResCode"
, R."ResName"                                     AS "ResName"
FROM ORSC R
WHERE R."frozenFor" = 'N'
ORDER BY R."ResCode"
