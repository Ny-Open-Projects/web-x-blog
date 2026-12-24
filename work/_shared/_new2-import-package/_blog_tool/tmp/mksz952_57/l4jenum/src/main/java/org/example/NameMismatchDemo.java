package org.example;

import org.springframework.beans.BeanUtils;

/**
 * 课程 7-11 的机制验证：字段命名大小写不一致导致的拷贝静默失败。
 * userName（大写N）与 username（全小写）在 BeanUtils 眼里是两个不同属性，
 * 拷贝被静默跳过——复现课程里"表里 username 为 NULL"的真实 bug。
 */
public class NameMismatchDemo {

    /** 修复前：大模型输出结构用 userName（驼峰） */
    public static class OutputBeforeFix {
        private String userName = "张三";
        private String phone = "13851881808";

        public String getUserName() {
            return userName;
        }

        public void setUserName(String userName) {
            this.userName = userName;
        }

        public String getPhone() {
            return phone;
        }

        public void setPhone(String phone) {
            this.phone = phone;
        }
    }

    /** 修复后：统一为全小写 username */
    public static class OutputAfterFix {
        private String username = "张三";
        private String phone = "13851881808";

        public String getUsername() {
            return username;
        }

        public void setUsername(String username) {
            this.username = username;
        }

        public String getPhone() {
            return phone;
        }

        public void setPhone(String phone) {
            this.phone = phone;
        }
    }

    /** JPA 实体：username 全小写，与表列一致 */
    public static class LostRegisterEntity {
        private String username;
        private String phone;

        public String getUsername() {
            return username;
        }

        public void setUsername(String username) {
            this.username = username;
        }

        public String getPhone() {
            return phone;
        }

        public void setPhone(String phone) {
            this.phone = phone;
        }
    }

    public static void main(String[] args) {
        LostRegisterEntity entity1 = new LostRegisterEntity();
        BeanUtils.copyProperties(new OutputBeforeFix(), entity1);
        System.out.println("===== 修复前: 输出字段 userName（大写N） =====");
        System.out.println("  username=" + entity1.getUsername() + "  <- 拷贝失败，落库即 NULL");
        System.out.println("  phone=" + entity1.getPhone());

        LostRegisterEntity entity2 = new LostRegisterEntity();
        BeanUtils.copyProperties(new OutputAfterFix(), entity2);
        System.out.println("===== 修复后: 输出字段统一为 username =====");
        System.out.println("  username=" + entity2.getUsername() + "  <- 拷贝成功");
        System.out.println("  phone=" + entity2.getPhone());
    }
}
