package org.example.gradingservice;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

// Override the local datasource so this smoke test never touches the real database.
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:grading-test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.api.title=Grading test",
        "app.api.description=Isolated test configuration",
        "app.api.version=test",
        "app.api.contact.name=Test",
        "app.api.contact.email=test@example.invalid",
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "logging.level.org.springframework.boot.security.autoconfigure=ERROR"
})
class GradingServiceApplicationTests {

    @Test
    void contextLoads() {
    }

}
