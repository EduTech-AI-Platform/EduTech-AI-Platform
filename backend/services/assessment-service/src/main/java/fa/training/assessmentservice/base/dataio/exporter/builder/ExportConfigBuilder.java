package fa.training.assessmentservice.base.dataio.exporter.builder;

import fa.training.assessmentservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.assessmentservice.base.dataio.exporter.component.ExportColumn;
import fa.training.assessmentservice.base.dataio.exporter.component.ExportSheetConfig;
import fa.training.assessmentservice.base.dataio.exporter.metadata.ExportFieldMeta;
import fa.training.assessmentservice.base.dataio.exporter.metadata.ExportMetadataCache;
import fa.training.assessmentservice.base.dataio.exporter.resolver.ExportValueResolver;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ExportConfigBuilder {

    ExportMetadataCache cache;
    ExportValueResolver resolver;

    public <T> ExportSheetConfig<T> build(Class<T> clazz) {

        ExportEntity meta = clazz.getAnnotation(ExportEntity.class);

        if (meta == null) {
            throw new IllegalStateException(
                    "Missing @Exportable on " + clazz.getName());
        }

        List<ExportFieldMeta> fields = cache.getMetadata(clazz);

        List<ExportColumn<T>> columns = fields.stream()
                .map(f -> new ExportColumn<T>(
                        f.header(),
                        obj -> resolver.resolve(obj, f)
                ))
                .toList();

        return new ExportSheetConfig<>(
                meta.sheetName(),
                columns
        );
    }
}
