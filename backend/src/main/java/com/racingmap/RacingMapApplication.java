package com.racingmap;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class RacingMapApplication {
    public static void main(String[] args) {
        SpringApplication.run(RacingMapApplication.class, args);
    }
}
