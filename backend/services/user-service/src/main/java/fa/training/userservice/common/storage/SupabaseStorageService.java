package fa.training.userservice.common.storage;

import fa.training.userservice.exception.BadRequestException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class SupabaseStorageService implements StorageService {

    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

    private static final List<String> ALLOWED_EXTENSIONS = List.of(
            ".jpg",
            ".jpeg",
            ".png",
            ".webp",
            ".gif"
    );

    private static final List<String> ALLOWED_CONTENT_TYPES = List.of(
            MediaType.IMAGE_JPEG_VALUE,
            MediaType.IMAGE_PNG_VALUE,
            "image/webp",
            "image/gif"
    );

    private final RestClient supabaseStorageRestClient;

    @Value("${supabase.url:}")
    private String supabaseUrl;

    @Value("${supabase.storage.bucket:images}")
    private String bucketName;

    @Override
    public String uploadAvatar(MultipartFile file, Long userId) {
        if (userId == null) {
            throw new BadRequestException("User ID must not be null");
        }

        validateImageFile(file);

        String extension = getFileExtension(file.getOriginalFilename());
        String fileName = UUID.randomUUID() + extension;
        String folderPath = "avatars/" + userId;

        return uploadFileInternal(file, folderPath, fileName);
    }

    @Override
    public String uploadFile(MultipartFile file, String folderPath) {
        validateImageFile(file);

        String extension = getFileExtension(file.getOriginalFilename());
        String fileName = UUID.randomUUID() + extension;

        return uploadFileInternal(file, folderPath, fileName);
    }

    private String uploadFileInternal(MultipartFile file, String folderPath, String fileName) {
        ensureSupabaseConfigured();

        String normalizedFolder = normalizeFolderPath(folderPath);
        String fullPath = normalizedFolder.isEmpty() ? fileName : normalizedFolder + "/" + fileName;

        String contentType = file.getContentType();
        if (contentType == null || contentType.isBlank()) {
            contentType = MediaType.APPLICATION_OCTET_STREAM_VALUE;
        }

        try {
            supabaseStorageRestClient.post()
                    .uri("/storage/v1/object/{bucket}/{path}", getBucketName(), fullPath)
                    .contentType(MediaType.parseMediaType(contentType))
                    .header("x-upsert", "false")
                    .body(file.getBytes())
                    .retrieve()
                    .toBodilessEntity();

            String publicUrl = buildPublicUrl(fullPath);
            log.info("Successfully uploaded file to Supabase Storage: {}", fullPath);
            return publicUrl;
        } catch (IOException exception) {
            log.error("Failed to read uploaded file", exception);
            throw new BadRequestException("Failed to read file content");
        } catch (Exception exception) {
            log.error("Failed to upload file to Supabase Storage", exception);
            throw new BadRequestException("Failed to upload image to Supabase Storage: " + exception.getMessage());
        }
    }

    @Override
    public void deleteFile(String fileUrl) {
        if (fileUrl == null || fileUrl.isBlank()) {
            return;
        }

        String baseUrl = getBaseUrl();
        String bucket = getBucketName();

        String publicPrefix = String.format("%s/storage/v1/object/public/%s/", baseUrl, bucket);

        if (!fileUrl.startsWith(publicPrefix)) {
            log.debug("Skip deletion because URL does not belong to bucket {}", bucket);
            return;
        }

        String relativePath = fileUrl.substring(publicPrefix.length());
        if (relativePath.isBlank()) {
            return;
        }

        try {
            supabaseStorageRestClient.method(org.springframework.http.HttpMethod.DELETE)
                    .uri("/storage/v1/object/{bucket}", bucket)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("prefixes", List.of(relativePath)))
                    .retrieve()
                    .toBodilessEntity();

            log.info("Successfully deleted file from Supabase Storage: {}", relativePath);
        } catch (Exception exception) {
            log.warn("Could not delete file from Supabase Storage: {}", relativePath, exception);
        }
    }

    private void validateImageFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Avatar file must not be empty");
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new BadRequestException("Avatar image size must not exceed 5MB");
        }

        String extension = getFileExtension(file.getOriginalFilename());
        String contentType = file.getContentType();

        boolean allowedExtension = ALLOWED_EXTENSIONS.contains(extension);
        boolean allowedContentType = contentType != null &&
                ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase(Locale.ROOT));

        if (!allowedExtension || !allowedContentType) {
            throw new BadRequestException("Invalid file type. Only JPG, PNG, WebP and GIF are allowed.");
        }
    }

    private String getFileExtension(String filename) {
        if (filename == null || filename.isBlank()) {
            return "";
        }

        int dotIndex = filename.lastIndexOf(".");
        if (dotIndex < 0 || dotIndex == filename.length() - 1) {
            return "";
        }

        return filename.substring(dotIndex).toLowerCase(Locale.ROOT);
    }

    private String normalizeFolderPath(String folderPath) {
        if (folderPath == null || folderPath.isBlank()) {
            return "";
        }

        return folderPath.trim()
                .replace("\\", "/")
                .replaceAll("^/+", "")
                .replaceAll("/+$", "");
    }

    private String buildPublicUrl(String fullPath) {
        return String.format("%s/storage/v1/object/public/%s/%s", getBaseUrl(), getBucketName(), fullPath);
    }

    private void ensureSupabaseConfigured() {
        if (getBaseUrl().isBlank()) {
            throw new BadRequestException("Supabase Storage is not configured. Please set SUPABASE_URL.");
        }
    }

    private String cleanConfigValue(String value) {
        if (value == null) {
            return "";
        }

        String trimmed = value.trim();
        while (trimmed.length() >= 2 &&
                ((trimmed.startsWith("\"") && trimmed.endsWith("\"")) ||
                 (trimmed.startsWith("'") && trimmed.endsWith("'")))) {
            trimmed = trimmed.substring(1, trimmed.length() - 1).trim();
        }

        return trimmed;
    }

    private String getBaseUrl() {
        return cleanConfigValue(supabaseUrl).replaceAll("/+$", "");
    }

    private String getBucketName() {
        String bucket = cleanConfigValue(bucketName);
        return bucket.isBlank() ? "images" : bucket;
    }
}
