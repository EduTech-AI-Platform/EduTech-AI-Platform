package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.LocalDate;

/**
 * Ngày nghỉ lễ (Holiday).
 * Bộ xếp lịch dùng bảng này để bỏ qua những ngày không học.
 * <p>
 * academyBrand = null → nghỉ toàn hệ thống.
 */
@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "holidays",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_holiday_date_brand",
                        columnNames = {"holiday_date", "academy_brand_id"}
                )
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("HOLIDAY")
@ResourceMenu(
        title = "Holidays",
        group = "Schedule Management",
        icon = "calendar-x",
        url = "/holidays",
        order = 2,
        permission = "HOLIDAY_READ"
)
public class Holiday extends BaseEntity {

    /**
     * Ngày nghỉ. Đặt tên cột là holiday_date để tránh xung đột với từ khóa SQL "date".
     */
    @Column(name = "holiday_date", nullable = false)
    LocalDate date;

    /** Lý do / tên kỳ nghỉ. Ví dụ: Tết Nguyên Đán */
    @Column(name = "name", nullable = false, length = 255)
    String name;

    /**
     * Áp dụng cho cơ sở (Academy Brand) nào.
     * Null = nghỉ toàn hệ thống.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "academy_brand_id")
    AcademyBrand academyBrand;

    @Column(name = "academy_brand_id", insertable = false, updatable = false)
    Long academyBrandId;
}
