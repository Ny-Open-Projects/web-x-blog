package org.example;

import org.springframework.beans.BeanUtils;

/**
 * 课程 7-10 的机制验证：LostRegisterOutput -> LostRegisterEntity 的属性拷贝。
 * 实测 BeanUtils.copyProperties 的同名拷贝规则：字段名与类型一致才拷贝，
 * output/finish 等实体没有的字段被跳过。
 */
public class CopyDemo {

    /** 大模型的结构化输出（课程 7-7 定义） */
    public static class LostRegisterOutput {
        private String output = "您的钱包已登记完成";
        private String username = "张三";
        private String phone = "13851881808";
        private String lostName = "钱包";
        private String lostType = "LV牌子";
        private boolean finish = true;

        public String getOutput() {
            return output;
        }

        public void setOutput(String output) {
            this.output = output;
        }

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

        public String getLostName() {
            return lostName;
        }

        public void setLostName(String lostName) {
            this.lostName = lostName;
        }

        public String getLostType() {
            return lostType;
        }

        public void setLostType(String lostType) {
            this.lostType = lostType;
        }

        public boolean getFinish() {
            return finish;
        }

        public void setFinish(boolean finish) {
            this.finish = finish;
        }
    }

    /** JPA 实体（业务字段与 BaseEntity 的 id/时间列省略） */
    public static class LostRegisterEntity {
        private String username;
        private String phone;
        private String lostName;
        private String lostType;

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

        public String getLostName() {
            return lostName;
        }

        public void setLostName(String lostName) {
            this.lostName = lostName;
        }

        public String getLostType() {
            return lostType;
        }

        public void setLostType(String lostType) {
            this.lostType = lostType;
        }
    }

    public static void main(String[] args) {
        LostRegisterOutput output = new LostRegisterOutput();
        LostRegisterEntity entity = new LostRegisterEntity();

        BeanUtils.copyProperties(output, entity);

        System.out.println(">> 拷贝后实体字段：");
        System.out.println("  username=" + entity.getUsername());
        System.out.println("  phone=" + entity.getPhone());
        System.out.println("  lostName=" + entity.getLostName());
        System.out.println("  lostType=" + entity.getLostType());
        System.out.println(">> output 话术与 finish 标记未进入实体（实体无同名字段），由流程层消费");
    }
}
