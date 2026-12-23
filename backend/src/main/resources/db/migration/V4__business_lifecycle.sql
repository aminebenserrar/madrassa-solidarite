ALTER TABLE needs ADD publication_state VARCHAR(12) NOT NULL CONSTRAINT df_need_publication DEFAULT 'PUBLIE';
GO
ALTER TABLE needs ADD CONSTRAINT ck_need_publication CHECK (publication_state IN ('PUBLIE','ARCHIVE'));
ALTER TABLE structures ADD validation_status VARCHAR(12) NOT NULL CONSTRAINT df_validation_status DEFAULT 'EN_ATTENTE', rejection_reason NVARCHAR(1000) NULL;
GO
UPDATE structures SET validation_status=CASE WHEN validated=1 THEN 'VALIDEE' ELSE 'EN_ATTENTE' END;
ALTER TABLE structures ADD CONSTRAINT ck_structure_validation CHECK
 ((validated=1 AND validation_status='VALIDEE') OR (validated=0 AND validation_status IN ('EN_ATTENTE','REFUSEE')));
ALTER TABLE structures ADD CONSTRAINT ck_structure_refusal CHECK (validation_status<>'REFUSEE' OR (rejection_reason IS NOT NULL AND LEN(LTRIM(RTRIM(rejection_reason)))>0));
-- V1 used generated constraint names: discover only donation status constraints.
DECLARE @sql NVARCHAR(MAX)=N'';
SELECT @sql=@sql+N'ALTER TABLE donations DROP CONSTRAINT '+QUOTENAME(name)+N';'
FROM sys.check_constraints WHERE parent_object_id=OBJECT_ID('donations') AND definition LIKE '%status%';
EXEC sp_executesql @sql;
ALTER TABLE donations ADD CONSTRAINT ck_donation_status CHECK (status IN ('PROPOSE','ACCEPTE','EN_COLLECTE','DISTRIBUE','REFUSE','ANNULE'));
ALTER TABLE donations ADD CONSTRAINT ck_donation_accepted CHECK
 ((status IN ('PROPOSE','REFUSE') AND accepted IS NULL)
 OR (status IN ('ACCEPTE','EN_COLLECTE','DISTRIBUE') AND accepted IS NOT NULL AND accepted BETWEEN 1 AND proposed)
 OR (status='ANNULE' AND (accepted IS NULL OR accepted BETWEEN 1 AND proposed)));
ALTER TABLE donations ADD request_id VARCHAR(36) NULL;
GO
CREATE UNIQUE INDEX ux_donation_request ON donations(donor_id,request_id) WHERE request_id IS NOT NULL;
ALTER TABLE donation_events ADD reason NVARCHAR(1000) NULL;
CREATE INDEX ix_operations_donation_type ON operations(donation_id,type);
CREATE TABLE action_events (
 id BIGINT IDENTITY PRIMARY KEY,
 author_id BIGINT NOT NULL REFERENCES users(id),
 entity_type VARCHAR(30) NOT NULL,
 entity_id BIGINT NOT NULL,
 action VARCHAR(40) NOT NULL,
 reason NVARCHAR(1000) NULL,
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
-- Refresh n.* after adding publication_state; reservation formula is unchanged.
EXEC sp_refreshview 'need_summary';
