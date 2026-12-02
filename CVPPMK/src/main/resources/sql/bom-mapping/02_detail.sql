-- 3.8 BOM Mapping, baris komponen @STEM_BOMMAPPINGD. Dihubungkan ke header lewat DocEntry.
SELECT
  D."DocEntry"                                    AS "DocEntry"
, D."LineId"                                      AS "Line"
/*@udf-cols @STEM_BOMMAPPINGD D*/
FROM "@STEM_BOMMAPPINGD" D
/*@udf-joins @STEM_BOMMAPPINGD D*/
ORDER BY D."DocEntry", D."LineId"
