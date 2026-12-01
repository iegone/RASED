INSERT INTO schools(name,address) VALUES('Legacy School','Muscat');
INSERT INTO users(school_id,role,name,phone,password_hash)
SELECT id,'admin','Legacy Admin','+96890001111','test-only-hash' FROM schools LIMIT 1;
INSERT INTO vehicles(school_id,number,plate)
SELECT id,'B1','TEST-1' FROM schools LIMIT 1;
