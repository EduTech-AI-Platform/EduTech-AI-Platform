package fa.training.userservice.common.storage;

import org.springframework.web.multipart.MultipartFile;

public interface StorageService {

    /**
     * Uploads an avatar image for the specified user and returns the public URL.
     *
     * @param file the avatar image file
     * @param userId the ID of the user
     * @return the public access URL of the uploaded avatar
     */
    String uploadAvatar(MultipartFile file, Long userId);

    /**
     * Uploads a file to the specified folder and returns the public URL.
     *
     * @param file the file to upload
     * @param folderPath destination folder path inside the bucket
     * @return the public access URL
     */
    String uploadFile(MultipartFile file, String folderPath);

    /**
     * Deletes a file from storage if it belongs to this storage system.
     *
     * @param fileUrl the public URL of the file to delete
     */
    void deleteFile(String fileUrl);
}
