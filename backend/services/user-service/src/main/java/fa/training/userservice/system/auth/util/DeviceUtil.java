package fa.training.userservice.system.auth.util;

import jakarta.servlet.http.HttpServletRequest;

public final class DeviceUtil {

    private DeviceUtil() {
    }

    public static String parseDeviceInfo(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return "Desktop Browser";
        }

        String browser = parseBrowser(userAgent);
        String os = parseOperatingSystem(userAgent);

        return browser + " on " + os;
    }

    private static String parseBrowser(String ua) {
        if (ua.contains("Edg/") || ua.contains("Edge/")) return "Microsoft Edge";
        if (ua.contains("OPR/") || ua.contains("Opera/")) return "Opera";
        if (ua.contains("Chrome/") && !ua.contains("Chromium")) return "Google Chrome";
        if (ua.contains("Safari/") && !ua.contains("Chrome/")) return "Apple Safari";
        if (ua.contains("Firefox/")) return "Mozilla Firefox";
        if (ua.contains("PostmanRuntime")) return "Postman";
        return "Web Browser";
    }

    private static String parseOperatingSystem(String ua) {
        if (ua.contains("Windows NT 10.0") || ua.contains("Windows NT 11.0") || ua.contains("Windows 10") || ua.contains("Windows 11")) {
            return "Windows";
        }
        if (ua.contains("Windows")) return "Windows";
        if (ua.contains("iPhone")) return "iPhone";
        if (ua.contains("iPad")) return "iPad";
        if (ua.contains("Macintosh") || ua.contains("Mac OS X")) return "macOS";
        if (ua.contains("Android")) return "Android";
        if (ua.contains("Linux")) return "Linux";
        return "Unknown OS";
    }

    public static String extractClientIp(HttpServletRequest request) {
        if (request == null) return null;
        String xForwardedFor = request.getHeader("X-Forwarded-For");
        if (xForwardedFor != null && !xForwardedFor.isBlank() && !"unknown".equalsIgnoreCase(xForwardedFor)) {
            return xForwardedFor.split(",")[0].trim();
        }
        String xRealIp = request.getHeader("X-Real-IP");
        if (xRealIp != null && !xRealIp.isBlank() && !"unknown".equalsIgnoreCase(xRealIp)) {
            return xRealIp.trim();
        }
        return request.getRemoteAddr();
    }
}
