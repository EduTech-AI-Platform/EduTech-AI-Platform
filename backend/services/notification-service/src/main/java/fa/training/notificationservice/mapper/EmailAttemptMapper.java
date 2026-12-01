package fa.training.notificationservice.mapper;

import fa.training.notificationservice.base.mapper.BaseMapperConfig;
import fa.training.notificationservice.base.mapper.IgnoreAuditFields;
import fa.training.notificationservice.domain.EmailAttempt;
import fa.training.notificationservice.dto.EmailAttemptDTO;
import fa.training.notificationservice.dto.RegisterEmailAttemptCommand;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

@Mapper(config = BaseMapperConfig.class, unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface EmailAttemptMapper {

    EmailAttemptDTO toDto(EmailAttempt emailAttempt);

    @IgnoreAuditFields
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "attemptCount", ignore = true)
    @Mapping(target = "lastError", ignore = true)
    @Mapping(target = "sentAt", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    EmailAttempt toEntity(RegisterEmailAttemptCommand command);
}
