package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.base.crud.dto.BaseFilter;
import fa.training.assessmentservice.base.crud.spec.FilterField;
import lombok.Getter;
import lombok.Setter;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;


@Getter
@Setter
public class RubricFilter extends BaseFilter {

    @FilterField
    private Long tenantId;

    @Override
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    public List<LocalDateTime> getCreatedRange() {
        return super.getCreatedRange();
    }

    @Override
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    public List<LocalDateTime> getUpdatedRange() {
        return super.getUpdatedRange();
    }
}
