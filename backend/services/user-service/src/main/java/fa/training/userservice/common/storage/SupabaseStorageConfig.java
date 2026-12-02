package fa.training.userservice.common.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.web.client.RestClient;

@Configuration
public class SupabaseStorageConfig {

    @Bean
    public RestClient supabaseStorageRestClient(
            RestClient.Builder builder,
            @Value("${supabase.url:}") String supabaseUrl,
            @Value("${supabase.secret-key:}") String secretKey
    ) {
        String normalizedUrl = cleanConfigValue(supabaseUrl)
                .replaceAll("/+$", "");

        String normalizedSecretKey = cleanConfigValue(secretKey);

        if (!normalizedUrl.isBlank()) {
            builder.baseUrl(normalizedUrl);
        }

        if (!normalizedSecretKey.isBlank()) {
            builder.defaultHeader(
                    HttpHeaders.AUTHORIZATION,
                    "Bearer " + normalizedSecretKey
            ).defaultHeader("apikey", normalizedSecretKey);
        }

        return builder.build();
    }

    private static String cleanConfigValue(String value) {
        if (value == null) {
            return "";
        }

        String trimmed = value.trim();

        while (trimmed.length() >= 2 &&
                ((trimmed.startsWith("\"") && trimmed.endsWith("\"")) ||
                 (trimmed.startsWith("'") && trimmed.endsWith("'")))) {
            trimmed = trimmed
                    .substring(1, trimmed.length() - 1)
                    .trim();
        }

        return trimmed;
    }
}
