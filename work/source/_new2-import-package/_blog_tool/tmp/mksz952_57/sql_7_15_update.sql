UPDATE lost_register SET username = '张三', phone = '13851881808', lost_name = '钱包', lost_type = '白色LV牌子' WHERE id = 1;
SELECT COUNT(*) AS row_count FROM lost_register;
SELECT id, username, lost_name, lost_type, created_date, updated_date FROM lost_register;
