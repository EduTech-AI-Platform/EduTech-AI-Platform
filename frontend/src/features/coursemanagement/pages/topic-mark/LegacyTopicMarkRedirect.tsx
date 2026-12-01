import { Navigate, useParams, useLocation } from "react-router-dom";

export function LegacyTopicMarkRedirect() {
  const { classId, topicId } = useParams<{ classId: string; topicId?: string }>();
  const { search, hash } = useLocation();
  const searchParams = new URLSearchParams(search);
  searchParams.set("tab", "marks");
  if (topicId) {
    searchParams.set("topicId", topicId);
  }

  const effectiveClassId = classId && /^\d+$/.test(classId) ? classId : "1";

  return (
    <Navigate
      to={{
        pathname: `/classes/${effectiveClassId}/detail`,
        search: `?${searchParams.toString()}`,
        hash,
      }}
      replace
    />
  );
}

