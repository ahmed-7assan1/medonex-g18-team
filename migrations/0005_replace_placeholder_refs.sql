-- NOT APPLIED. Replace the 12 placeholder references on the live D1 with the 23 real ones from Ahmed's docx (Nov 30).
-- Needs his yes. Touches only the refs table: deletes ONLY rows that are still the exact placeholder text, then inserts.
-- Review the FLAG rows first (see docs/refs-side-by-side.md).
DELETE FROM refs WHERE title='Reference title goes here' AND authors='Author names' AND source='Journal or source' AND year='2026' AND url='';
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Third European Evidence-based Consensus on Diagnosis and Management of Ulcerative Colitis','Magro F, et al.','Journal of Crohn''s and Colitis 11(6):649-670','2017','https://pubmed.ncbi.nlm.nih.gov/28158501/',1);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('British Society of Gastroenterology consensus guidelines on the management of inflammatory bowel disease in adults','Lamb CA, et al.','Gut','2019','https://pubmed.ncbi.nlm.nih.gov/31562236/',2);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Ulcerative Colitis: Definition & Facts','','NIDDK','','https://www.niddk.nih.gov/health-information/digestive-diseases/ulcerative-colitis/definition-facts',3);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Types of Ulcerative Colitis','','Crohn''s & Colitis Foundation','','https://www.crohnscolitisfoundation.org/patientsandcaregivers/what-is-ulcerative-colitis/types-of-ulcerative-colitis',4);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Ulcerative Colitis','','MedlinePlus','','https://medlineplus.gov/ulcerativecolitis.html',5);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Ulcerative Colitis','','Merck Manual','','https://www.merckmanuals.com/professional/gastrointestinal-disorders/inflammatory-bowel-disease-ibd/ulcerative-colitis',6);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('ACG','','American College of Gastroenterology','','https://gi.org/journals-publications/ebgi/alkazzi_aug2025/',7);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Ulcerative Colitis','','Cleveland Clinic','','https://my.clevelandclinic.org/health/diseases/10351-ulcerative-colitis',8);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Ulcerative colitis','','NHS','','https://www.nhs.uk/conditions/ulcerative-colitis/',9);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Ulcerative colitis: symptoms and causes','','NIDDK','','https://www.niddk.nih.gov/health-information/digestive-diseases/ulcerative-colitis/symptoms-causes',10);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Ulcerative colitis','Le Berre et al.','The Lancet','','https://pubmed.ncbi.nlm.nih.gov/37573077/',11);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Ulcerative colitis pathophysiology','','Biology Insights','','https://biologyinsights.com/what-happens-in-ulcerative-colitis-pathophysiology/',12);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Histopathology consensus','','Asia Pacific Association of Gastroenterology','','https://pmc.ncbi.nlm.nih.gov/articles/PMC12365448/',13);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Ulcerative colitis microscopy','','Histopathology.guru','','https://www.histopathology.guru/ulcerative-colitis/',14);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Ulcerative colitis symptoms and causes','','Mayo Clinic','','https://www.mayoclinic.org/diseases-conditions/ulcerative-colitis/symptoms-causes/syc-20353326',15);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Signs and symptoms of ulcerative colitis','','Crohn''s & Colitis Foundation','','https://www.crohnscolitisfoundation.org/patientsandcaregivers/what-is-ulcerative-colitis/symptoms',16);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Extraintestinal manifestations of inflammatory bowel disease','Rogler et al.','(journal not given in file)','','https://pmc.ncbi.nlm.nih.gov/articles/PMC8564770/',17);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Guidelines on Extraintestinal Manifestations in IBD','','ECCO','','https://doi.org/10.1093/ecco-jcc/jjad108',18);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Robbins & Cotran','','Textbook','','',19);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Harrison''s','','Textbook','','',20);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Clinical Guideline Update on Ulcerative Colitis in Adults','','ACG','','https://doi.org/10.14309/ajg.0000000000003463',21);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Treatment for Ulcerative Colitis','','NIDDK','','https://www.niddk.nih.gov/health-information/digestive-diseases/ulcerative-colitis/treatment',22);
INSERT INTO refs(title,authors,source,year,url,pos) VALUES('Management of acute severe ulcerative colitis','','Frontline Gastroenterology','','https://doi.org/10.1136/flgastro-2026-103736',23);
