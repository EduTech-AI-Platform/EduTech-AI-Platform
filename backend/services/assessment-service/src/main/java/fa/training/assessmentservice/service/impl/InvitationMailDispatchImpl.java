package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.config.InvitationMailProperties;
import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.enums.InvitationEmailStatus;
import fa.training.assessmentservice.enums.InviteLinkStatus;
import fa.training.assessmentservice.helper.InvitationLinks;
import fa.training.assessmentservice.messaging.EmailRequestedMessage;
import fa.training.assessmentservice.messaging.InvitationMailComposer;
import fa.training.assessmentservice.messaging.InvitationMailException;
import fa.training.assessmentservice.messaging.InvitationMailPublisher;
import fa.training.assessmentservice.repository.CandidateGroupMemberRepository;
import fa.training.assessmentservice.service.InvitationMailDispatch;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class InvitationMailDispatchImpl implements InvitationMailDispatch {
    private static final int MAX_ERROR_LENGTH = 300;

    private final CandidateGroupMemberRepository members;
    private final InvitationLinks links;
    private final InvitationMailComposer composer;
    private final InvitationMailPublisher publisher;
    private final InvitationMailProperties properties;
    private final Clock clock;
    private final TransactionTemplate transaction;

    private record Prepared(UUID memberId, String tokenHash, EmailRequestedMessage message) {
    }

    @Override
    public int dispatchDue() {
        List<UUID> due = members.findDueEmailIds(InvitationEmailStatus.PENDING, clock.instant(),
                PageRequest.of(0, properties.batchSize()));
        int queued = 0;
        for (UUID memberId : due) {
            try {
                if (dispatchOne(memberId)) {
                    queued++;
                }
            } catch (RuntimeException ex) {
                log.error("Could not process the invitation mail of candidate {}", memberId, ex);
            }
        }
        return queued;
    }

    private boolean dispatchOne(UUID memberId) {
        Prepared prepared = transaction.execute(status -> prepare(memberId));
        if (prepared == null) {
            return false;
        }
        try {
            publisher.publish(prepared.message());
        } catch (InvitationMailException ex) {
            finish(prepared, false, ex.isRetryable(), ex.getMessage());
            return false;
        } catch (RuntimeException ex) {
            finish(prepared, false, true, ex.toString());
            return false;
        }
        return finish(prepared, true, true, null);
    }

    private Prepared prepare(UUID memberId) {
        Instant now = now();
        CandidateGroupMember member = members.findLockedById(memberId).orElse(null);
        if (member == null
                || member.getInvitationEmailStatus() != InvitationEmailStatus.PENDING
                || member.getInvitationEmailNextAt().isAfter(now)) {
            return null;
        }
        CandidateGroup group = member.getGroup();
        if (group.getStatus() == InviteLinkStatus.REVOKED) {
            fail(member, "The link has been revoked");
            return null;
        }
        if (!now.isBefore(group.getEndsAt())) {
            fail(member, "The group has ended");
            return null;
        }
        String link = links.renew(member, group, now);
        member.setInvitationEmailAttempts(member.getInvitationEmailAttempts() + 1);
        member.setInvitationEmailNextAt(now.plus(properties.lease()));
        EmailRequestedMessage message = composer.compose(member, group, link, ZoneId.of(member.getInvitationEmailZone()));
        return new Prepared(member.getId(), member.getInvitationTokenHash(), message);
    }

    private boolean finish(Prepared prepared, boolean success, boolean retryable, String error) {
        return Boolean.TRUE.equals(transaction.execute(status -> members.findById(prepared.memberId())
                .map(member -> record(member, prepared, success, retryable, error))
                .orElse(false)));
    }

    private boolean record(CandidateGroupMember member, Prepared prepared, boolean success, boolean retryable,
                           String error) {
        if (member.getInvitationEmailStatus() != InvitationEmailStatus.PENDING
                || !prepared.tokenHash().equals(member.getInvitationTokenHash())) {
            log.info("The invitation of candidate {} changed while its mail was being sent; leaving it as it is",
                    member.getId());
            return false;
        }
        Instant now = now();
        if (success) {
            member.setInvitationEmailStatus(InvitationEmailStatus.QUEUED);
            member.setInvitationEmailAt(now);
            member.setInvitationEmailNextAt(null);
            member.setInvitationEmailZone(null);
            member.setInvitationEmailError(null);
            return true;
        }
        if (!retryable || member.getInvitationEmailAttempts() >= properties.maxAttempts()) {
            fail(member, error);
        } else {
            member.setInvitationEmailError(shorten(error));
            member.setInvitationEmailNextAt(now.plus(backoff(member.getInvitationEmailAttempts())));
            log.warn("Cannot queue the invitation mail of candidate {} ({}); will retry at {}",
                    member.getId(), error, member.getInvitationEmailNextAt());
        }
        return false;
    }

    private void fail(CandidateGroupMember member, String error) {
        member.setInvitationEmailStatus(InvitationEmailStatus.FAILED);
        member.setInvitationEmailNextAt(null);
        member.setInvitationEmailZone(null);
        member.setInvitationEmailError(shorten(error));
        log.error("The invitation mail of candidate {} will not be sent: {}", member.getId(), error);
    }

    private Duration backoff(int attempts) {
        long factor = 1L << Math.min(attempts - 1, 20);
        Duration delay = properties.retryBase().multipliedBy(factor);
        return delay.compareTo(properties.retryMax()) > 0 ? properties.retryMax() : delay;
    }

    private String shorten(String error) {
        return error == null ? null : error.substring(0, Math.min(error.length(), MAX_ERROR_LENGTH));
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }
}
