package fa.training.assessmentservice.security;

import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.Collection;

public class ActorAuthentication extends AbstractAuthenticationToken {

    private final CurrentActor actor;
    private final Jwt jwt;

    public ActorAuthentication(CurrentActor actor, Jwt jwt, Collection<? extends GrantedAuthority> authorities) {
        super(authorities);
        this.actor = actor;
        this.jwt = jwt;
        setAuthenticated(true);
    }

    @Override
    public Object getCredentials() {
        return jwt;
    }

    @Override
    public Object getPrincipal() {
        return actor;
    }

    @Override
    public String getName() {
        return actor.userId() == null ? jwt.getSubject() : actor.userId().toString();
    }
}
