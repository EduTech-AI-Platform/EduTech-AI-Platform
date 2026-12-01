package org.example.gradingservice;

import org.example.gradingservice.config.SecurityConfig;
import org.example.gradingservice.controller.DemoSubmittedAiController;
import org.example.gradingservice.service.impl.DemoSubmittedAiService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import java.util.UUID;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(DemoSubmittedAiController.class)
@Import(SecurityConfig.class)
@ActiveProfiles("local-demo")
@TestPropertySource(properties="app.review.demo-submissions.enabled=true")
class DemoSubmittedAiSecurityTest {
    @Autowired private MockMvc mvc;
    @MockitoBean private DemoSubmittedAiService service;
    @MockitoBean private org.example.gradingservice.helper.ReviewPermissionGuard permissions;
    private static final String URL="/api/v1/dev/exm012/submissions/e0121220-0000-4000-8000-000000000301/ai-proposals";
    @Test void onlyAllowsLocalDemoPostAndKeepsOtherRoutesAuthenticated() throws Exception {
        when(service.generate(any())).thenReturn(new DemoSubmittedAiService.Result(UUID.randomUUID(),"test",null));
        mvc.perform(post(URL).with(request -> { request.setRemoteAddr("127.0.0.1"); return request; })).andExpect(status().isOk());
        mvc.perform(post(URL).with(request -> { request.setRemoteAddr("203.0.113.1"); return request; })).andExpect(status().isUnauthorized());
        mvc.perform(post(URL).header("Origin","https://untrusted.example").with(request -> { request.setRemoteAddr("127.0.0.1"); return request; })).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/answer-reviews/assignments")).andExpect(status().isUnauthorized());
        verify(service,times(1)).generate(any());
    }
}
