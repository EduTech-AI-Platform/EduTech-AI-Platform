package fa.training.assessmentservice.base.dataio.exporter.variant;


import fa.training.assessmentservice.base.dataio.common.FileFormat;
import fa.training.assessmentservice.base.dataio.exporter.component.ExportSheetConfig;

import java.io.IOException;
import java.io.OutputStream;
import java.util.List;

public interface Exporter {

    FileFormat format();

    <T> void export(
            List<T> data,
            ExportSheetConfig<T> config,
            OutputStream os
    ) throws IOException;
}


