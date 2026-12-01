package fa.training.assessmentservice.messaging;

public interface InvitationMailPublisher {

    void publish(EmailRequestedMessage message);
}
