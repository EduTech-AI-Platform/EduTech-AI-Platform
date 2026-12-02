package fa.training.userservice.usermanagement.lookup;

/** Minimal catalog data for user table filters; never contains role permissions. */
public record UserLookupOption(Long id, String name, String code, String type, boolean isActive) { }
