package fa.training.courseservice;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/courses")
public class CourseController {
    private final CourseRepository repository;
    public CourseController(CourseRepository repository) { this.repository = repository; }

    @GetMapping public List<Course> findAll() { return repository.findAll(); }
    @GetMapping("/{id}") public Course find(@PathVariable UUID id) { return repository.findById(id).orElseThrow(); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public Course create(@Valid @RequestBody CourseRequest request) { return repository.save(new Course(request.code(), request.name())); }
    @PutMapping("/{id}")
    public Course update(@PathVariable UUID id, @Valid @RequestBody CourseRequest request) {
        Course course = find(id); course.update(request.name(), request.active()); return repository.save(course);
    }
    public record CourseRequest(@NotBlank String code, @NotBlank String name, boolean active) { }
}
