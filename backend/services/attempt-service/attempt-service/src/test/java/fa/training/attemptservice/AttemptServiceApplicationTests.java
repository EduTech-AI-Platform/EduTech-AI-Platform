package fa.training.attemptservice;

import fa.training.attemptservice.dto.MonitoringConfigDTO;
import fa.training.attemptservice.service.MonitoringConfigService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@ActiveProfiles("test")
@AutoConfigureMockMvc(addFilters = false)
class AttemptServiceApplicationTests {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    MonitoringConfigService monitoringConfigService;

    @Test
    void contextLoads() {
    }

    @Test
    void createMonitoringConfigReturnsConfig() throws Exception {
        UUID configId = UUID.randomUUID();
        MonitoringConfigDTO response = new MonitoringConfigDTO();
        response.setId(configId);
        response.setAssessmentId(UUID.randomUUID());
        response.setEnabled(false);
        response.setReviewEnabled(false);

        given(monitoringConfigService.create(any(MonitoringConfigDTO.class)))
                .willReturn(response);

        String request = """
                {
                  "assessmentId": "%s",
                  "enabled": false,
                  "reviewEnabled": false,
                  "rules": [],
                  "permissions": []
                }
                """.formatted(UUID.randomUUID());

        mockMvc.perform(post("/api/v1/monitoring-configs")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(configId.toString()))
                .andExpect(jsonPath("$.enabled").value(false));
    }

    @Test
    void getMonitoringConfigByIdReturnsConfig() throws Exception {
        UUID configId = UUID.randomUUID();
        MonitoringConfigDTO response = new MonitoringConfigDTO();
        response.setId(configId);
        response.setAssessmentId(UUID.randomUUID());
        response.setEnabled(false);
        response.setReviewEnabled(false);

        given(monitoringConfigService.getById(configId)).willReturn(response);

        mockMvc.perform(get("/api/v1/monitoring-configs/{id}", configId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(configId.toString()))
                .andExpect(jsonPath("$.assessmentId").value(response.getAssessmentId().toString()));
    }

    @Test
    void updateMonitoringConfigAndRulesReturnsUpdatedConfig() throws Exception {
        UUID configId = UUID.randomUUID();
        UUID assessmentId = UUID.randomUUID();
        MonitoringConfigDTO response = new MonitoringConfigDTO();
        response.setId(configId);
        response.setAssessmentId(assessmentId);
        response.setEnabled(false);
        response.setReviewEnabled(false);

        given(monitoringConfigService.update(eq(configId), any(MonitoringConfigDTO.class)))
                .willReturn(response);

        String request = """
                {
                  "assessmentId": "%s",
                  "enabled": false,
                  "reviewEnabled": false,
                  "noticeContent": "updated notice",
                  "rules": [],
                  "permissions": []
                }
                """.formatted(assessmentId);

        mockMvc.perform(put("/api/v1/monitoring-configs/{id}", configId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(configId.toString()))
                .andExpect(jsonPath("$.assessmentId").value(assessmentId.toString()));
    }
}
