package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.enums.AssessmentType;

import java.util.List;

public final class DevAssessmentFixtures {
    public static final String CATEGORY_CODE = "DEV_SAMPLE";
    public static final String CATEGORY_NAME = "Development Samples";
    public static final String CATEGORY_DESCRIPTION = "Assessment records created by the development data seeder.";

    private static final List<AssessmentSeed> ASSESSMENTS = List.of(
            new AssessmentSeed(
                    "Java Core - Nộp bài cuối khóa",
                    "Bài tập Java Core dành cho học viên; nộp bài dưới dạng tệp.",
                    AssessmentType.FILE_UPLOAD,
                    90,
                    2
            ),
            new AssessmentSeed(
                    "Spring Boot REST API - Nộp link Git",
                    "Hoàn thiện REST API bằng Spring Boot và gửi đường dẫn repository.",
                    AssessmentType.URL,
                    120,
                    1
            ),
            new AssessmentSeed(
                    "SQL và thiết kế cơ sở dữ liệu",
                    "Bài thực hành thiết kế schema và truy vấn dữ liệu; nộp kết quả dưới dạng tệp.",
                    AssessmentType.FILE_UPLOAD,
                    75,
                    2
            ),
            new AssessmentSeed(
                    "React Fundamentals - Nộp link demo",
                    "Xây dựng giao diện React và gửi đường dẫn bản demo có thể truy cập.",
                    AssessmentType.URL,
                    90,
                    1
            ),
            new AssessmentSeed(
                    "System Design - Hồ sơ kiến trúc",
                    "Trình bày phương án thiết kế hệ thống và nộp tài liệu mô tả.",
                    AssessmentType.FILE_UPLOAD,
                    120,
                    1
            )
    );

    private DevAssessmentFixtures() {
    }

    public static List<AssessmentSeed> assessments() {
        return ASSESSMENTS;
    }

    public record AssessmentSeed(
            String title,
            String description,
            AssessmentType type,
            int durationMinutes,
            int maxAttempts
    ) {
    }
}
