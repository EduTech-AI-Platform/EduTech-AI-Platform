import axiosInstance from "@/shared/api/axios";

interface AuthorRow {
  id: number | string;
  firstName?: string | null;
  lastName?: string | null;
}

export const assessmentAuthorsApi = {
  getNames: async (ids: string[], signal?: AbortSignal): Promise<Record<string, string>> => {
    if (!ids.length) return {};
    const params = new URLSearchParams({ page: "0", size: String(ids.length) });
    ids.forEach(id => params.append("ids", id));
    const { data } = await axiosInstance.get<{ content: AuthorRow[] }>("/users", { params, signal });
    const names: Record<string, string> = {};
    for (const user of data.content) {
      const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
      if (name) names[String(user.id)] = name;
    }
    return names;
  },
};
