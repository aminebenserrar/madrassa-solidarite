INSERT INTO categories(label) VALUES (N'Fournitures scolaires'),(N'Livres et manuels'),(N'Matériel informatique'),(N'Mobilier scolaire'),(N'Équipement pédagogique');
GO
CREATE VIEW need_summary AS
SELECT n.*,s.name AS structure_name,s.region,s.address,c.label AS category,
 COALESCE(t.received,0) AS received,COALESCE(t.reserved,0) AS reserved,
 n.requested-COALESCE(t.received,0)-COALESCE(t.reserved,0) AS available,
 CASE WHEN COALESCE(t.received,0)=0 THEN 'EN_ATTENTE' WHEN t.received<n.requested THEN 'PARTIELLEMENT_SATISFAIT' ELSE 'SATISFAIT' END AS status
FROM needs n JOIN structures s ON n.structure_id=s.id JOIN categories c ON n.category_id=c.id
OUTER APPLY (
 SELECT SUM(CAST(COALESCE(r.quantity,0) AS BIGINT)) AS received,
 SUM(CAST(CASE WHEN d.status IN ('ACCEPTE','EN_COLLECTE') THEN d.accepted ELSE 0 END AS BIGINT)) AS reserved
 FROM donations d LEFT JOIN receipts r ON r.donation_id=d.id WHERE d.need_id=n.id
) t;
