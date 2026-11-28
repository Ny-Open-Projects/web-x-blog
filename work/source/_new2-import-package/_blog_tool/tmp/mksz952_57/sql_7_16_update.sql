-- 会话B：模型按手机号查到记录（id=1），补充特征后 finish=true -> UPDATE WHERE id=1
SELECT COUNT(*) AS row_count FROM lost_register;
UPDATE lost_register SET lost_name = '钱包', lost_type = '白色的LV钱包' WHERE id = 1;
SELECT COUNT(*) AS row_count FROM lost_register;
SELECT id, username, phone, lost_name, lost_type, created_date, updated_date FROM lost_register;
