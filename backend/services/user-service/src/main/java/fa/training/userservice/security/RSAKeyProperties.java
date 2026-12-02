package fa.training.userservice.security;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.jwk.RSAKey;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.interfaces.RSAPrivateCrtKey;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.RSAPublicKeySpec;
import java.util.Base64;

@Component
@Getter
@Setter
@FieldDefaults(level = AccessLevel.PRIVATE)
public class RSAKeyProperties {

    private static final String PEM_HEADER = "-----BEGIN PRIVATE KEY-----";
    private static final String PEM_FOOTER = "-----END PRIVATE KEY-----";

    RSAPublicKey publicKey;
    RSAPrivateKey privateKey;
    String keyId;

    public RSAKeyProperties(@Value("${app.jwt.private-key-file:./jwt-private.pem}") String privateKeyFile,
                            @Value("${app.jwt.generate-if-missing:true}") boolean generateIfMissing) {
        Path file = Path.of(privateKeyFile);
        RSAPrivateCrtKey loaded = Files.exists(file) ? read(file) : createWhenAllowed(file, generateIfMissing);
        this.privateKey = loaded;
        this.publicKey = publicKeyOf(loaded);
        this.keyId = thumbprintOf(this.publicKey);
    }

    private RSAPrivateCrtKey createWhenAllowed(Path file, boolean generateIfMissing) {
        if (!generateIfMissing) {
            throw new IllegalStateException("JWT private key file not found: " + file
                    + ". Provide it, or set app.jwt.generate-if-missing=true for local development only.");
        }
        KeyPair pair = KeyGeneratorUtil.generateRsaKey();
        RSAPrivateCrtKey key = (RSAPrivateCrtKey) pair.getPrivate();
        write(file, key);
        return key;
    }

    private RSAPrivateCrtKey read(Path file) {
        try {
            String pem = Files.readString(file, StandardCharsets.UTF_8)
                    .replace(PEM_HEADER, "").replace(PEM_FOOTER, "").replaceAll("\\s", "");
            byte[] der = Base64.getDecoder().decode(pem);
            return (RSAPrivateCrtKey) KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(der));
        } catch (Exception ex) {
            throw new IllegalStateException("Cannot read the JWT private key from " + file, ex);
        }
    }

    private void write(Path file, RSAPrivateCrtKey key) {
        try {
            if (file.toAbsolutePath().getParent() != null) {
                Files.createDirectories(file.toAbsolutePath().getParent());
            }
            String body = Base64.getMimeEncoder(64, "\n".getBytes(StandardCharsets.UTF_8)).encodeToString(key.getEncoded());
            Files.writeString(file, PEM_HEADER + "\n" + body + "\n" + PEM_FOOTER + "\n", StandardCharsets.UTF_8);
        } catch (IOException ex) {
            throw new IllegalStateException("Cannot write the JWT private key to " + file, ex);
        }
    }

    private RSAPublicKey publicKeyOf(RSAPrivateCrtKey key) {
        try {
            return (RSAPublicKey) KeyFactory.getInstance("RSA")
                    .generatePublic(new RSAPublicKeySpec(key.getModulus(), key.getPublicExponent()));
        } catch (Exception ex) {
            throw new IllegalStateException("Cannot derive the JWT public key", ex);
        }
    }

    private String thumbprintOf(RSAPublicKey key) {
        try {
            return new RSAKey.Builder(key).build().computeThumbprint().toString();
        } catch (JOSEException ex) {
            throw new IllegalStateException("Cannot compute the JWT key id", ex);
        }
    }
}
