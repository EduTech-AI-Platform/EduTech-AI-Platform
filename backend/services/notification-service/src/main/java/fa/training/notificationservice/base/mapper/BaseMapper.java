package fa.training.notificationservice.base.mapper;

import fa.training.notificationservice.base.domain.BaseEntity;
import fa.training.notificationservice.base.dto.BaseDTO;
import org.mapstruct.BeanMapping;
import org.mapstruct.InheritConfiguration;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

public interface BaseMapper<
        E extends BaseEntity,
        D extends BaseDTO> {

    @InheritConfiguration(name = "toEntityFromRegister")
    E toEntity(D dto);

    D toResponse(E entity);

    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    void update(@MappingTarget E entity, D dto);
}

