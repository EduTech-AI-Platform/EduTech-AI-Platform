package fa.training.userservice.system.auth.verify;

import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.view.RedirectView;

@Controller
@RequiredArgsConstructor
@RequestMapping("/verify")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Verification", description = "Manage verification-related operations")
public class VerificationController {

    VerificationService verificationService;

    @NonFinal
    @Value("${app.frontend-domain}")
    String frontendDomain;

    @GetMapping
    public RedirectView verify(
            @RequestParam("token") String token
    ) {
        String base = (frontendDomain != null ? frontendDomain : "http://localhost:5173").replaceAll("/+$", "");
        boolean success = verificationService.verifyEmail(token);
        return new RedirectView(base + "/login?verified=" + success);
    }
}
