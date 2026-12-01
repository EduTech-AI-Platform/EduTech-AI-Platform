package fa.training.assessmentservice.service;

import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.domain.Rubric;
import fa.training.assessmentservice.domain.RubricCriterion;
import fa.training.assessmentservice.domain.RubricVersion;
import fa.training.assessmentservice.dto.RubricDTO;
import fa.training.assessmentservice.helper.RubricScoreValidator;
import fa.training.assessmentservice.mapper.RubricMapper;
import fa.training.assessmentservice.repository.RubricCriterionRepository;
import fa.training.assessmentservice.repository.RubricRepository;
import fa.training.assessmentservice.repository.RubricVersionRepository;
import fa.training.assessmentservice.service.impl.RubricServiceImpl;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class RubricVersionScoreTest {
    @Test
    void metadataUpdateCopiesMaximumIntoNewVersionAndKeepsOldCriteria() {
        RubricRepository rubrics = mock(RubricRepository.class);
        RubricVersionRepository versions = mock(RubricVersionRepository.class);
        RubricCriterionRepository criteria = mock(RubricCriterionRepository.class);
        RubricMapper mapper = mock(RubricMapper.class);
        RubricServiceImpl service = new RubricServiceImpl(mock(AutoSpecBuilder.class),
                rubrics, mapper, versions, criteria, new RubricScoreValidator());

        Rubric rubric = new Rubric();
        rubric.setId(UUID.randomUUID());
        rubric.setTenantId(1L);
        rubric.setTitle("Programming");
        RubricVersion oldVersion = new RubricVersion(rubric, 1);
        oldVersion.setId(UUID.randomUUID());
        RubricCriterion oldCriterion = new RubricCriterion(oldVersion, "OOP", "Original", 1, BigDecimal.TEN);
        oldCriterion.setId(UUID.randomUUID());

        when(rubrics.findForUpdate(rubric.getId())).thenReturn(Optional.of(rubric));
        when(rubrics.findById(rubric.getId())).thenReturn(Optional.of(rubric));
        when(rubrics.saveAndFlush(rubric)).thenReturn(rubric);
        when(versions.findTopByRubric_IdAndTenantIdOrderByVersionNumberDesc(rubric.getId(), rubric.getTenantId()))
                .thenReturn(Optional.of(oldVersion));
        when(criteria.findByRubricVersion_IdAndTenantIdOrderByDisplayOrderAsc(oldVersion.getId(), rubric.getTenantId()))
                .thenReturn(List.of(oldCriterion));
        when(versions.save(any(RubricVersion.class))).thenAnswer(invocation -> {
            RubricVersion version = invocation.getArgument(0);
            version.setId(UUID.randomUUID());
            return version;
        });

        RubricDTO mapped = new RubricDTO();
        mapped.setId(rubric.getId());
        mapped.setTenantId(rubric.getTenantId());
        when(mapper.toResponse(rubric)).thenReturn(mapped);
        RubricDTO request = new RubricDTO();
        request.setTitle("Updated title");
        // criteria == null: sao chép phân bổ điểm của version trước.
        service.update(rubric.getId(), request);

        ArgumentCaptor<RubricCriterion> saved = ArgumentCaptor.forClass(RubricCriterion.class);
        verify(criteria).save(saved.capture());
        RubricCriterion copy = saved.getValue();
        assertThat(copy).isNotSameAs(oldCriterion);
        assertThat(copy.getRubricVersion().getVersionNumber()).isEqualTo(2);
        assertThat(copy.getMaxScore()).isEqualByComparingTo("10");
        assertThat(oldCriterion.getRubricVersion()).isSameAs(oldVersion);
        assertThat(oldCriterion.getMaxScore()).isEqualByComparingTo("10");
        when(versions.findByRubric_IdAndTenantIdAndVersionNumber(rubric.getId(), rubric.getTenantId(), 1))
                .thenReturn(Optional.of(oldVersion));
        fa.training.assessmentservice.dto.RubricVersionDTO response = service.getVersion(rubric.getId(), 1);
        assertThat(response.getTenantId()).isEqualTo(rubric.getTenantId());
        assertThat(response.getCriteria().get(0).getDisplayOrder()).isEqualTo(1);
        assertThat(response.getCriteria().get(0).getCriterionId()).isEqualTo(oldCriterion.getId());
    }
}
