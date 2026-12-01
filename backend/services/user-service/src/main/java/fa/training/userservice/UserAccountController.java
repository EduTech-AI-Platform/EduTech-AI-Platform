package fa.training.userservice;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController @RequestMapping("/api/v1/users")
public class UserAccountController {
    private final UserAccountRepository repository;
    public UserAccountController(UserAccountRepository repository) { this.repository = repository; }
    @GetMapping public List<UserAccount> findAll() { return repository.findAll(); }
    @GetMapping("/{id}") public UserAccount find(@PathVariable UUID id) { return repository.findById(id).orElseThrow(); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public UserAccount create(@Valid @RequestBody UserRequest request) { return repository.save(new UserAccount(request.email(), request.displayName())); }
    @PutMapping("/{id}")
    public UserAccount update(@PathVariable UUID id, @Valid @RequestBody UserRequest request) {
        UserAccount user = find(id); user.update(request.displayName(), request.active()); return repository.save(user);
    }
    public record UserRequest(@Email @NotBlank String email, @NotBlank String displayName, boolean active) { }
}
