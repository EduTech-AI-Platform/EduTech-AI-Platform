package fa.training.userservice.system.auth.accountsetup;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.exception.AccountStateConflictException;
import fa.training.userservice.usermanagement.passwordpolicy.PasswordPolicyService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

@Controller
@RequestMapping("/api/auth/account-setup/temporary")
public class TemporaryPasswordPageController {
    private final TemporaryPasswordSetupService setup;
    private final PasswordPolicyService policies;
    private final String loginUrl;

    public TemporaryPasswordPageController(TemporaryPasswordSetupService setup, PasswordPolicyService policies,
            @Value("${app.frontend-domain}") String frontendUrl) {
        this.setup = setup;
        this.policies = policies;
        this.loginUrl = frontendUrl.replaceAll("/+$", "") + "/login";
    }

    @PostMapping
    public String show(@RequestParam(value = "token", required = false) String token, Model model, HttpServletResponse response) {
        prepare(model, response);
        try {
            setup.verify(token);
            model.addAttribute("token", token);
            model.addAttribute("policy", policies.getActivePolicy());
        } catch (BadRequestException | AccountStateConflictException ex) {
            model.addAttribute("error", "The setup session is invalid or expired. Please sign in again.");
        }
        return "auth/temporary-password";
    }

    @PostMapping("/complete")
    public String complete(@RequestParam(value = "token", required = false) String token,
            @RequestParam(value = "password", required = false) String password,
            @RequestParam(value = "confirmPassword", required = false) String confirmation,
            Model model, HttpServletResponse response) {
        prepare(model, response);
        try {
            setup.complete(token, password, confirmation);
            model.addAttribute("completed", true);
        } catch (BadRequestException | AccountStateConflictException ex) {
            model.addAttribute("error", ex.getMessage());
            try {
                setup.verify(token);
                model.addAttribute("token", token);
                model.addAttribute("policy", policies.getActivePolicy());
            } catch (BadRequestException | AccountStateConflictException invalid) {
                model.addAttribute("error", "The setup session is invalid or expired. Please sign in again.");
            }
        }
        return "auth/temporary-password";
    }

    private void prepare(Model model, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        // Native form POSTs under no-referrer can send Origin: null and fail CORS through the dev proxy.
        // Keep same-origin form submissions identifiable while suppressing cross-origin referrers.
        response.setHeader("Referrer-Policy", "same-origin");
        model.addAttribute("loginUrl", loginUrl);
    }
}
