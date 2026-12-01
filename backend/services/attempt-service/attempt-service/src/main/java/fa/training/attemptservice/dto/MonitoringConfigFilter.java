package fa.training.attemptservice.dto;
import com.fasterxml.jackson.annotation.JsonProperty;
import fa.training.attemptservice.base.crud.dto.BaseFilter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class MonitoringConfigFilter extends BaseFilter {
}
