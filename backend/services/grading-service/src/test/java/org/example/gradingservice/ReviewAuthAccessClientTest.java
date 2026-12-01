package org.example.gradingservice;

import com.sun.net.httpserver.HttpServer;
import org.example.gradingservice.config.ReviewAuthProperties;
import org.example.gradingservice.service.impl.ReviewAuthAccessClient;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import static org.assertj.core.api.Assertions.*;

class ReviewAuthAccessClientTest {
    @Test void readsCurrentGlobalCodesFromAuthEnvelopeAndFailsClosedDuringOutage() throws Exception {
        HttpServer server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
        int[] status={200};String[] body={"{\"data\":{\"globalPermissionCodes\":[\"REVIEW_READ\"],\"permissionCodes\":[\"REVIEW_MODERATE\"]}}"};String[] authorization={null};
        server.createContext("/api/me/access",exchange -> {
            authorization[0]=exchange.getRequestHeaders().getFirst("Authorization");byte[] bytes=body[0].getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type","application/json");exchange.sendResponseHeaders(status[0],bytes.length);exchange.getResponseBody().write(bytes);exchange.close();
        });server.start();
        try {
            ReviewAuthProperties properties=new ReviewAuthProperties();properties.setBaseUrl("http://127.0.0.1:"+server.getAddress().getPort());
            ReviewAuthAccessClient client=new ReviewAuthAccessClient(properties);
            assertThat(client.globalPermissions("unit-test-token")).containsExactly("REVIEW_READ");assertThat(authorization[0]).isEqualTo("Bearer unit-test-token");
            status[0]=503;body[0]="{}";
            assertThatThrownBy(() -> client.globalPermissions("unit-test-token")).isInstanceOfSatisfying(OAuth2AuthenticationException.class,
                    error -> assertThat(error.getError().getErrorCode()).isEqualTo("temporarily_unavailable"));
            status[0]=401;
            assertThatThrownBy(() -> client.globalPermissions("unit-test-token")).isInstanceOfSatisfying(OAuth2AuthenticationException.class,
                    error -> assertThat(error.getError().getErrorCode()).isEqualTo("invalid_token"));
        } finally {server.stop(0);}
    }
}
