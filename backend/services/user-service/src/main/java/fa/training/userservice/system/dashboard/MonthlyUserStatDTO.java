package fa.training.userservice.system.dashboard;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class MonthlyUserStatDTO {
    private String month;
    private Long trainees;
    private Long instructors;
}