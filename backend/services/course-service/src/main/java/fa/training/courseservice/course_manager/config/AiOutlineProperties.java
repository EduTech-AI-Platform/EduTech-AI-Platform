package fa.training.courseservice.course_manager.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "app.ai")
@Getter
@Setter
public class AiOutlineProperties {

    private Gemini gemini = new Gemini();
    private Outline outline = new Outline();

    @Getter
    @Setter
    public static class Gemini {
        private String apiKey = "";
        private String model = "gemini-2.5-flash";
        private String baseUrl = "https://generativelanguage.googleapis.com/v1beta";
        private int timeoutSeconds = 60;
    }

    @Getter
    @Setter
    public static class Outline {
        private int maxChapters = 15;
        private int maxSessionsPerChapter = 10;
        private int maxActivitiesPerSession = 6;
        private int minActivityMinutes = 5;
        private int maxActivityMinutes = 480;
    }
}

