package fa.training.notificationservice.service;

import fa.training.notificationservice.enums.KindMailFailure;
import jakarta.mail.internet.AddressException;
import org.eclipse.angus.mail.smtp.SMTPAddressFailedException;
import org.eclipse.angus.mail.smtp.SMTPSendFailedException;
import org.springframework.mail.MailParseException;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.MailSendException;
import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.Deque;

@Component
public class MailFailureClassifier {

    public KindMailFailure classify(Throwable failure) {
        Deque<Throwable> pending = new ArrayDeque<>();
        pending.add(failure);
        while (!pending.isEmpty()) {
            Throwable current = pending.poll();
            if (current instanceof MailParseException
                    || current instanceof MailPreparationException
                    || current instanceof AddressException) {
                return KindMailFailure.PERMANENT;
            }
            if (current instanceof SMTPSendFailedException smtp) {
                return fromReturnCode(smtp.getReturnCode());
            }
            if (current instanceof SMTPAddressFailedException address) {
                return fromReturnCode(address.getReturnCode());
            }
            if (current.getCause() != null) {
                pending.add(current.getCause());
            }
            if (current instanceof MailSendException send) {
                pending.addAll(send.getFailedMessages().values());
            }
        }
        return KindMailFailure.TRANSIENT;
    }

    public String describe(Throwable failure) {
        Throwable root = failure;
        while (root.getCause() != null) {
            root = root.getCause();
        }
        String message = root.getMessage() == null ? "" : root.getMessage().lines().findFirst().orElse("");
        return root.getClass().getSimpleName() + ": " + message;
    }

    private KindMailFailure fromReturnCode(int returnCode) {
        return returnCode >= 500 ? KindMailFailure.PERMANENT : KindMailFailure.TRANSIENT;
    }
}
