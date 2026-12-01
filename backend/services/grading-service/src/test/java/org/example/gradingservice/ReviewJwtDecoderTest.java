package org.example.gradingservice;

import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.*;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.*;
import com.sun.net.httpserver.HttpServer;
import org.example.gradingservice.config.ReviewAuthConfig;
import org.example.gradingservice.config.ReviewAuthProperties;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.*;
import tools.jackson.databind.json.JsonMapper;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import static org.assertj.core.api.Assertions.*;

class ReviewJwtDecoderTest {
    private String token(RSAKey key,String issuer,String type,Instant expiry) throws Exception {
        SignedJWT token = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID("test").build(),
                new JWTClaimsSet.Builder().issuer(issuer).subject("teacher@example.invalid").claim("uid",3L).claim("type",type)
                        .issueTime(Date.from(Instant.now().minusSeconds(300))).expirationTime(Date.from(expiry)).build());
        token.sign(new RSASSASigner(key));return token.serialize();
    }
    @Test void verifiesSignatureIssuerExpiryAndAccessTokenTypeUsingPublicJwks() throws Exception {
        RSAKey key = new RSAKeyGenerator(2048).keyID("test").generate();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
        server.createContext("/jwks",exchange -> {
            byte[] body=JsonMapper.builder().build().writeValueAsString(new JWKSet(key.toPublicJWK()).toJSONObject()).getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type","application/json");exchange.sendResponseHeaders(200,body.length);exchange.getResponseBody().write(body);exchange.close();
        });server.start();
        try {
            ReviewAuthProperties properties=new ReviewAuthProperties();properties.setJwkSetUri("http://127.0.0.1:"+server.getAddress().getPort()+"/jwks");
            JwtDecoder decoder=new ReviewAuthConfig().reviewJwtDecoder(properties);
            assertThat(decoder.decode(token(key,"rbac-api","AccessToken",Instant.now().plusSeconds(300))).getClaimAsString("type")).isEqualTo("AccessToken");
            assertThatThrownBy(() -> decoder.decode(token(key,"wrong-issuer","AccessToken",Instant.now().plusSeconds(300)))).isInstanceOf(JwtException.class);
            assertThatThrownBy(() -> decoder.decode(token(key,"rbac-api","GuestToken",Instant.now().plusSeconds(300)))).isInstanceOf(JwtException.class);
            assertThatThrownBy(() -> decoder.decode(token(key,"rbac-api","AccessToken",Instant.now().minusSeconds(180)))).isInstanceOf(JwtException.class);
            RSAKey other=new RSAKeyGenerator(2048).keyID("test").generate();
            assertThatThrownBy(() -> decoder.decode(token(other,"rbac-api","AccessToken",Instant.now().plusSeconds(300)))).isInstanceOf(JwtException.class);
        } finally {server.stop(0);}
    }
}
