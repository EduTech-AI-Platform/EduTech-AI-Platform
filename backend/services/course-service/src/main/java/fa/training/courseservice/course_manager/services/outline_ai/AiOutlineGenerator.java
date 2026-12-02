package fa.training.courseservice.course_manager.services.outline_ai;

import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineChapterPreviewDTO;

import java.util.List;

public interface AiOutlineGenerator {
    List<TopicOutlineChapterPreviewDTO> generateOutline(AiPromptContext context);
}

