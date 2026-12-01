package fa.training.userservice;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity @Table(name = "user_accounts")
public class UserAccount {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    private String email;
    private String displayName;
    private boolean active = true;
    protected UserAccount() { }
    public UserAccount(String email, String displayName) { this.email = email; this.displayName = displayName; }
    public UUID getId() { return id; }
    public String getEmail() { return email; }
    public String getDisplayName() { return displayName; }
    public boolean isActive() { return active; }
    public void update(String displayName, boolean active) { this.displayName = displayName; this.active = active; }
}
