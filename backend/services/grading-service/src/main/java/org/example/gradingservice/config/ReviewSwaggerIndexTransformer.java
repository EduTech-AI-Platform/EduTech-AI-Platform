package org.example.gradingservice.config;

import java.io.IOException;
import java.io.InputStream;
import org.springdoc.core.properties.SwaggerUiConfigParameters;
import org.springdoc.core.properties.SwaggerUiConfigProperties;
import org.springdoc.core.properties.SwaggerUiOAuthProperties;
import org.springdoc.core.providers.ObjectMapperProvider;
import org.springdoc.webmvc.ui.SwaggerIndexPageTransformer;
import org.springdoc.webmvc.ui.SwaggerWelcomeCommon;
import org.springframework.stereotype.Component;

/** Keeps one controller group and sorts its operations by the numbered @Operation summary. */
@Component
public class ReviewSwaggerIndexTransformer extends SwaggerIndexPageTransformer {
    public ReviewSwaggerIndexTransformer(SwaggerUiConfigProperties config, SwaggerUiOAuthProperties oauth,
            SwaggerWelcomeCommon welcome, ObjectMapperProvider mapper) {
        super(config, oauth, welcome, mapper);
    }

    @Override
    protected String defaultTransformations(SwaggerUiConfigParameters parameters, InputStream input) throws IOException {
        String initializer = super.defaultTransformations(parameters, input);
        // A UI sorter is needed because one URL can contain both GET and POST operations.
        return initializer.replace("window.ui = SwaggerUIBundle({", """
                window.ui = SwaggerUIBundle({
                  operationsSorter: function(a, b) {
                    const left = a.get("operation").get("summary") || "";
                    const right = b.get("operation").get("summary") || "";
                    return left.localeCompare(right, "en", {numeric: true});
                  },
                """);
    }
}
