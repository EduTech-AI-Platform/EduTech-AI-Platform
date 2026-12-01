package org.example.gradingservice;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

// Chỉ tồn tại trong src/test; production không có rubric giả hoặc fallback điểm.
class AssessmentRubricTestServer implements AutoCloseable {
    static final String RUBRIC_ONE = "41000000-0000-0000-0000-000000000001";
    static final String RUBRIC_TWO = "41000000-0000-0000-0000-000000000002";
    private final HttpServer server;
    volatile String overrideBody;
    volatile int status = 200;
    volatile int requests;
    volatile int failOnRequest = Integer.MAX_VALUE;
    volatile String lastPath;
    volatile String lastAuthorization;
    AssessmentRubricTestServer() {
        try {
            server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/api/v1/rubric/", exchange -> {
                requests++;
                lastAuthorization = exchange.getRequestHeaders().getFirst("Authorization");
                lastPath = exchange.getRequestURI().getPath();
                String tenant = lastPath.contains(RUBRIC_TWO) ? "2" : "1";
                String rubric = lastPath.contains(RUBRIC_TWO) ? RUBRIC_TWO : RUBRIC_ONE;
                byte[] body = (overrideBody == null ? validBody(tenant, rubric) : overrideBody).getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(requests == failOnRequest ? 503 : status, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.start();
        } catch (IOException exception) { throw new IllegalStateException(exception); }
    }
    String baseUrl() { return "http://127.0.0.1:" + server.getAddress().getPort(); }
    static String validBody(String tenant, String rubric) {
        return """
          {"id":"42000000-0000-0000-0000-000000000001","rubricId":"%s","tenantId":%s,"versionNumber":1,
           "title":"Source rubric","criteria":[
            {"criterionId":"43000000-0000-0000-0000-000000000001","name":"Criterion from assessment A","description":"Source A","displayOrder":1,"maxScore":4},
            {"criterionId":"43000000-0000-0000-0000-000000000002","name":"Criterion from assessment B","description":"Source B","displayOrder":2,"maxScore":3},
            {"criterionId":"43000000-0000-0000-0000-000000000003","name":"Criterion from assessment C","description":"Source C","displayOrder":3,"maxScore":3}]}
          """.formatted(rubric, tenant);
    }
    @Override public void close() { server.stop(0); }
}
