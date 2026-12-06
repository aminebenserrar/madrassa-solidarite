-- Actual operations may occur earlier than planned; preserve both dates.
DECLARE @constraintName NVARCHAR(128);
SELECT @constraintName=name FROM sys.check_constraints
WHERE parent_object_id=OBJECT_ID('operations') AND definition LIKE '%completed_at%';
IF @constraintName IS NOT NULL EXEC('ALTER TABLE operations DROP CONSTRAINT '+@constraintName);
