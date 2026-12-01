package org.example.gradingservice.config;

import org.example.gradingservice.helper.GradingFormula;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
public class GradingConfig {

    @Bean
    public Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    public GradingFormula gradingFormula(GradingProperties properties) {
        return new GradingFormula(properties.getMultipleChoiceMode());
    }
}
