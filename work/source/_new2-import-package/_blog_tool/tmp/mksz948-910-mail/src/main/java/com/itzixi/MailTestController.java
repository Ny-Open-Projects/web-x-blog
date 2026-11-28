package com.itzixi;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * 验证用控制器（非课程代码）：验证 spring.mail 配置与 JavaMailSender 发信链路
 */
@RestController
@Slf4j
public class MailTestController {

    private final JavaMailSender mailSender;
    private final String from;

    public MailTestController(JavaMailSender mailSender, @Value("${spring.mail.username}") String from) {
        this.mailSender = mailSender;
        this.from = from;
    }

    public record MailRequest(String to, String subject, String text) {
    }

    @PostMapping("mail/test")
    public Map<String, Object> test(@RequestBody MailRequest req) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(req.to());
        message.setSubject(req.subject());
        message.setText(req.text());
        mailSender.send(message);
        log.info("mail sent to {}", req.to());
        return Map.of("result", "sent", "from", from, "to", req.to());
    }

}
