package com.itzixi;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
public class Application {

    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }

    @RestController
    public static class ProbeController {

        @Value("${spring.profiles.active:unknown}")
        private String activeProfile;

        @Value("${db.url}")
        private String dbUrl;

        @Value("${redis.password}")
        private String redisPassword;

        @Value("${websearch.url}")
        private String websearchUrl;

        @Value("${web.domain}")
        private String webDomain;

        @GetMapping("/probe")
        public String probe() {
            return String.format(
                    "{\"profile\": \"%s\", \"db.url\": \"%s\", \"redis.password\": \"%s\", \"websearch.url\": \"%s\", \"web.domain\": \"%s\"}",
                    activeProfile, dbUrl, redisPassword, websearchUrl, webDomain);
        }
    }
}
