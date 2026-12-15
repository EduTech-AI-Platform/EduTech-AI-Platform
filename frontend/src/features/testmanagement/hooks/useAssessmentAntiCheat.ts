import { monitoringConfigApi } from "@/features/testmanagement/api/monitoring-config.api";
import { useQuery } from "@tanstack/react-query";

const MONITORING_CONFIGS_PATH = "/monitoring-configs";
const CONFIG_LOOKUP_PAGE_SIZE = 1;

export function antiCheatSettingsPath(assessmentId: string, configId: string | null): string {
  return configId
    ? MONITORING_CONFIGS_PATH + "/" + configId + "/edit"
    : MONITORING_CONFIGS_PATH + "/create?assessmentId=" + encodeURIComponent(assessmentId);
}

export function useAssessmentAntiCheat(assessmentId: string | undefined, enabled: boolean) {
  const lookup = useQuery({
    queryKey: ["monitoring-config-for-assessment", assessmentId],
    queryFn: async () => {
      const page = await monitoringConfigApi.getAll({
        assessmentId,
        page: 0,
        size: CONFIG_LOOKUP_PAGE_SIZE,
      });
      return (
        page.content.find(
          (config) => config.assessmentId.toLowerCase() === (assessmentId as string).toLowerCase(),
        ) ?? null
      );
    },
    enabled: enabled && Boolean(assessmentId),
    staleTime: 30000,
    retry: false,
  });
  const configId = lookup.data?.id ?? null;
  return {
    configId,
    isConfigured: configId !== null,
    isLoading: lookup.isLoading,
    settingsPath: assessmentId ? antiCheatSettingsPath(assessmentId, configId) : MONITORING_CONFIGS_PATH,
  };
}
