package fa.training.userservice.usermanagement.securitysettings;

public interface SecuritySettingService {

    SecuritySettingDTO getSettings();

    SecuritySettingDTO updateSettings(SecuritySettingDTO dto);
}

