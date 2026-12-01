package fa.training.assessmentservice.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "app.security.permissions")
public record PermissionProperties(
        @DefaultValue("ASSESSMENT_READ") String read,
        @DefaultValue("ASSESSMENT_CREATE") String create,
        @DefaultValue("ASSESSMENT_UPDATE") String update,
        @DefaultValue("ASSESSMENT_DELETE") String delete,
        @DefaultValue("ASSESSMENT_IMPORT") String importData,
        @DefaultValue("ASSESSMENT_EXPORT") String exportData,
        @DefaultValue("ASSESSMENT_TAKE") String take,
        @DefaultValue("ASSESSMENT_GROUP_VIEW_ALL") String groupViewAll
) {
}
