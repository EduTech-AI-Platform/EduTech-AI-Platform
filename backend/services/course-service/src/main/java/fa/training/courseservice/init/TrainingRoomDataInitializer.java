package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.TrainingRoom;
import fa.training.courseservice.course_manager.repositories.TrainingRoomRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Order(18)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TrainingRoomDataInitializer implements CommandLineRunner {

    TrainingRoomRepository trainingRoomRepository;

    @Override
    @Transactional
    public void run(String... args) {
        upsert("LAB_201", "Lab 201", 30, "F-Ville 1 - Tầng 2", 1, "Computer Lab with 30 desktop workstations");
        upsert("LAB_202", "Lab 202", 25, "F-Ville 1 - Tầng 2", 2, "Computer Lab with 25 desktop workstations");
        upsert("MEET_B", "Meeting Room B", 15, "F-Town 1 - Tầng 3", 3, "Equipped with video conferencing and projector");
        upsert("ROOM_301", "Room 301", 40, "F-Ville 2 - Tầng 3", 4, "Standard lecture training room with 40 seats");
        upsert("ROOM_302", "Room 302", 35, "F-Ville 2 - Tầng 3", 5, "Standard lecture training room with 35 seats");
        upsert("ONLINE_TEAMS", "Online MS Teams", 100, "Virtual Classroom", 6, "Virtual meeting link for online lectures and webinars");

        log.info("Ensured training room seed data: LAB_201, LAB_202, MEET_B, ROOM_301, ROOM_302, ONLINE_TEAMS.");
    }

    private void upsert(String code, String name, Integer capacity, String building, Integer displayOrder, String description) {
        TrainingRoom entity = trainingRoomRepository.findByCode(code)
                .orElseGet(TrainingRoom::new);

        entity.setCode(code);
        entity.setName(name);
        entity.setCapacity(capacity);
        entity.setBuilding(building);
        entity.setDisplayOrder(displayOrder);
        entity.setDescription(description);
        entity.setIsActive(true);

        trainingRoomRepository.save(entity);
    }
}

