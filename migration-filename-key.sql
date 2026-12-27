-- Run in the database that contains the existing annotation table.
SELECT filename, COUNT(*) AS copies
FROM `1151538_hw4`
GROUP BY filename
HAVING COUNT(*) > 1;

-- A duplicate causes ALTER TABLE to fail and leaves the annotations intact.
SET @hw4_key_sql = CASE
    WHEN EXISTS (
            SELECT index_name
            FROM information_schema.statistics
            WHERE
                table_schema = DATABASE()
                AND table_name = '1151538_hw4'
                AND non_unique = 0
            GROUP BY index_name
            HAVING COUNT(*) = 1 AND MAX(column_name = 'filename' AND sub_part IS NULL) = 1
        ) THEN 'SELECT ''filename is already unique'' AS status'
    WHEN EXISTS (
            SELECT 1
            FROM information_schema.statistics
            WHERE
                table_schema = DATABASE()
                AND table_name = '1151538_hw4'
                AND index_name = 'PRIMARY'
        ) THEN 'ALTER TABLE `1151538_hw4` ADD UNIQUE KEY (`filename`)'
    ELSE 'ALTER TABLE `1151538_hw4` ADD PRIMARY KEY (`filename`)'
END;

PREPARE hw4_key_migration FROM @hw4_key_sql;
EXECUTE hw4_key_migration;
DEALLOCATE PREPARE hw4_key_migration;
