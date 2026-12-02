package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.SQLRestriction;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.init.annotation.ResourcePermission;
import fa.training.courseservice.usermanagement.rbac.authorization.DepartmentScopedEntity;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.util.ArrayList;
import java.util.List;

/**
 * Mẫu lịch học trong tuần (Slot Pattern).
 * Định nghĩa lớp học vào những thứ nào, ca nào — dùng lại cho nhiều lớp.
 * <p>
 * academyBrand = null → dùng chung toàn hệ thống.
 * department   = null → không giới hạn phòng ban.
 */
@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "slot_patterns")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("SLOT_PATTERN")
@ResourceMenu(
        title = "Slot Patterns",
        group = "Schedule Management",
        icon = "calendar-days",
        url = "/slot-patterns",
        order = 1,
        permission = "SLOT_PATTERN_READ"
)
public class SlotPattern extends BaseEntity implements DepartmentScopedEntity {

    /** Mã mẫu, unique. Ví dụ: FULL_TIME_MON_FRI */
    @Column(name = "code", nullable = false, unique = true, length = 100)
    String code;

    /** Tên hiển thị. Ví dụ: Full Time 2,3,4,5,6 */
    @Column(name = "name", nullable = false, length = 255)
    String name;

    /**
     * Áp dụng cho cơ sở (Academy Brand) nào.
     * Null = mẫu dùng chung toàn hệ thống.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "academy_brand_id")
    AcademyBrand academyBrand;

    @Column(name = "academy_brand_id", insertable = false, updatable = false)
    Long academyBrandId;

    /**
     * Áp dụng cho phòng ban / site nào.
     * Null = không giới hạn phòng ban.
     */
    @Column(name = "department_id")
    Long departmentId;

    @Column(name = "department_code", length = 100)
    String departmentCode;

    @Column(name = "department_name", length = 255)
    String departmentName;

    /** Danh sách ca học thuộc mẫu này. */
    @Builder.Default
    @SQLRestriction("is_active = true")
    @OneToMany(mappedBy = "slotPattern", cascade = CascadeType.ALL, orphanRemoval = false, fetch = FetchType.LAZY)
    @OrderBy("dayOfWeek ASC, sectionNo ASC")
    List<SlotSection> slotSections = new ArrayList<>();

    // -------------------------------------------------------------------------
    // DepartmentScopedEntity
    // -------------------------------------------------------------------------

    @Override
    public Long getDepartmentId() {
        return departmentId;
    }

    // -------------------------------------------------------------------------
    // Display helper — dùng cho dropdown giao diện
    // -------------------------------------------------------------------------

    /**
     * Trả về chuỗi hiển thị kiểu: [HCM] [FTOWN-1] Full Time 2,3,4,5,6
     */
    public String getDisplayOption() {
        StringBuilder sb = new StringBuilder();
        if (academyBrand != null) {
            sb.append("[").append(academyBrand.getCode()).append("] ");
        }
        if (departmentCode != null && !departmentCode.isBlank()) {
            sb.append("[").append(departmentCode).append("] ");
        }
        sb.append(name);
        return sb.toString();
    }
}
