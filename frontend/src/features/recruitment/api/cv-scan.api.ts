import axios from "@/shared/api/axios";

export type Kind = "CV" | "JD";
export interface Evidence { id: string; page: number; quote: string }
export interface Source {
  id: string;
  sourceId: string;
  kind: Kind;
  evidence: Evidence[];
  ocrRequiredPages: number[];
  payload: { criteria?: {
    id: string;
    priority: string;
    description: string;
    evidence: Evidence;
    value?: number | null;
    unit?: string | null;
    operator?: string | null;
  }[] };
}
export interface Assessment {
  results: { criterionId: string; status: string; reason: string; evidenceIds: string[]; observedMonths?: number | null }[];
  semanticPending?: boolean;
}
export interface BatchDocument {
  status: string;
  sourceId?: string | null;
  extractionId?: string | null;
  errorCode?: string | null;
}
export interface BatchItem extends BatchDocument {
  id: string;
  filename: string;
  assessment?: Assessment | null;
  reused?: boolean;
}
export interface CvBatch {
  id: string;
  status: string;
  jd?: BatchDocument | null;
  items: BatchItem[];
  counts: { total: number; completed: number; failed: number; waiting?: number; reused?: number };
}
export interface SavedCv {
  id: string;
  filename: string;
}
const base = "/v1/cv-batches";
const batchPath = (id: string) => `${base}/${encodeURIComponent(id)}`;

async function addFile(id: string, document: "jd" | "items", departmentId: number | undefined, file: File) {
  const body = new FormData();
  body.append("file", file);
  if (departmentId !== undefined) body.append("departmentId", String(departmentId));
  return (await axios.post<CvBatch>(`${batchPath(id)}/${document}`, body, {
    headers: { "Content-Type": "multipart/form-data" },
  })).data;
}

export const cvBatchApi = {
  async create(departmentId: number | undefined) {
    return (await axios.post<CvBatch>(base, { departmentId })).data;
  },
  async get(id: string, departmentId: number | undefined, signal?: AbortSignal) {
    return (await axios.get<CvBatch>(batchPath(id), { params: { departmentId }, signal })).data;
  },
  addFile,
  async saved(departmentId: number | undefined, signal?: AbortSignal) {
    return (await axios.get<SavedCv[]>(`${base}/sources`, { params: { departmentId }, signal })).data;
  },
  async addExisting(id: string, departmentId: number | undefined, sourceId: string) {
    return (await axios.post<CvBatch>(`${batchPath(id)}/items/existing`, { departmentId, sourceId })).data;
  },
  async confirm(id: string, departmentId: number | undefined) {
    return (await axios.post<CvBatch>(`${batchPath(id)}/confirm`, { departmentId })).data;
  },
  async retry(id: string, departmentId: number | undefined, itemId?: string) {
    const path = itemId ? `items/${encodeURIComponent(itemId)}/retry` : "jd/retry";
    return (await axios.post<CvBatch>(`${batchPath(id)}/${path}`, { departmentId })).data;
  },
  async extraction(id: string, departmentId: number | undefined, signal?: AbortSignal) {
    return (await axios.get<Source>(`${base}/documents/extractions/${encodeURIComponent(id)}`,
      { params: { departmentId }, signal })).data;
  },
};

export const cvScanApi = {
  async extract(departmentId: number | undefined, kind: Kind, file: File) {
    const body = new FormData();
    body.append("file", file);
    body.append("kind", kind);
    if (departmentId !== undefined) body.append("departmentId", String(departmentId));
    return (await axios.post<Source>(`${base}/documents`, body, {
      headers: { "Content-Type": "multipart/form-data" },
    })).data;
  },
  async page(departmentId: number | undefined, sourceId: string, page: number, signal: AbortSignal) {
    return (await axios.get<Blob>(`${base}/documents/${encodeURIComponent(sourceId)}/pages/${page}`, {
      responseType: "blob", params: { departmentId }, signal,
    })).data;
  },
  async assess(departmentId: number | undefined, cvId: string, jdId: string) {
    return (await axios.post<Assessment>(`${base}/assessment`, { departmentId, cvId, jdId })).data;
  },
  async reviseThreshold(departmentId: number | undefined, jdId: string, criterionId: string, value: number) {
    return (await axios.patch<Source>(
      `${base}/documents/${encodeURIComponent(jdId)}/criteria/${encodeURIComponent(criterionId)}`,
      { departmentId, value },
    )).data;
  },
};
