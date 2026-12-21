import { SmartVoiceAssistant } from "@/shared/components/voice/SmartVoiceAssistant";
import type { SmartVoiceAssistantProps } from "@/shared/components/voice/SmartVoiceAssistant";
import { userApi } from "@/features/usermanagement/api/user.api";
import { getSmartUserVoiceFields } from "./user-voice-fields";
import type { SmartUserVoiceOptions, UserVoiceFieldName } from "./user-voice-fields";
import type { VoiceFieldSpec } from "@/shared/components/voice/voice-field.types";

export interface VoiceFormAssistantProps extends Omit<SmartVoiceAssistantProps<UserVoiceFieldName>, "fields" | "onExtractText" | "onExtractAudio">, SmartUserVoiceOptions {}

export function VoiceFormAssistant(props: VoiceFormAssistantProps) {
  const fields = getSmartUserVoiceFields(props);
  const metadata = (allowed: VoiceFieldSpec<UserVoiceFieldName>[]) => ({
    mode: props.mode, userType: props.userType,
    allowedFields: allowed.map(({name}) => name),
    catalogOptions: Object.fromEntries(allowed.filter(({inputKind}) => inputKind === "multi-catalog").map(({name,options}) => [name, options?.slice(0,500).map(({id,label}) => ({id:String(id),label})) ?? []])),
  });
  return <SmartVoiceAssistant {...props} fields={fields} contextBadge={props.userType}
    onExtractText={(transcript, allowed) => userApi.extractVoiceSummary({transcript,...metadata(allowed)})}
    onExtractAudio={(audio, allowed) => userApi.extractVoiceAudio(audio, metadata(allowed))} />;
}
