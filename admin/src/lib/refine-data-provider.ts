import type { BaseRecord, CreateParams, CreateResponse, CrudFilter, CustomParams, CustomResponse, DataProvider, DeleteOneParams, DeleteOneResponse, GetListParams, GetListResponse, GetOneParams, GetOneResponse, HttpError, UpdateParams, UpdateResponse } from "@refinedev/core";

const apiUrl = "/api";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json", ...init.headers } : init?.headers,
  });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => ({})) as { data?: T; message?: string; code?: string };
  if (!response.ok) {
    throw { message: payload.message ?? "تعذر تنفيذ الطلب", statusCode: response.status, code: payload.code ?? "API_ERROR" } satisfies HttpError;
  }
  return payload.data as T;
}

function filterRecords<T extends BaseRecord>(records: T[], filters: CrudFilter[] = []) {
  return records.filter((record) => filters.every((filter) => {
    if ("value" in filter && Array.isArray(filter.value)) return true;
    if (!("field" in filter) || filter.value === undefined || filter.value === "") return true;
    const value = String(filter.value).toLocaleLowerCase("ar");
    if (filter.field === "search") return [record.name, record.code].some((item) => String(item ?? "").toLocaleLowerCase("ar").includes(value));
    const current = String(record[filter.field] ?? "").toLocaleLowerCase("ar");
    return filter.operator === "eq" ? current === value : current.includes(value);
  }));
}

export const rasedDataProvider: DataProvider = {
  getApiUrl: () => apiUrl,
  getList: async <TData extends BaseRecord = BaseRecord>({ resource, filters, sorters }: GetListParams): Promise<GetListResponse<TData>> => {
    let data = filterRecords(await request<TData[]>(`${apiUrl}/${resource}`), filters);
    for (const sorter of [...(sorters ?? [])].reverse()) {
      data = [...data].sort((left, right) => String(left[sorter.field] ?? "").localeCompare(String(right[sorter.field] ?? ""), "ar") * (sorter.order === "desc" ? -1 : 1));
    }
    return { data, total: data.length };
  },
  getOne: async <TData extends BaseRecord = BaseRecord>({ resource, id }: GetOneParams): Promise<GetOneResponse<TData>> => ({ data: await request<TData>(`${apiUrl}/${resource}/${id}`) }),
  create: async <TData extends BaseRecord = BaseRecord, TVariables = Record<string, unknown>>({ resource, variables }: CreateParams<TVariables>): Promise<CreateResponse<TData>> => ({ data: await request<TData>(`${apiUrl}/${resource}`, { method: "POST", body: JSON.stringify(variables) }) }),
  update: async <TData extends BaseRecord = BaseRecord, TVariables = Record<string, unknown>>({ resource, id, variables }: UpdateParams<TVariables>): Promise<UpdateResponse<TData>> => ({ data: await request<TData>(`${apiUrl}/${resource}/${id}`, { method: "PATCH", body: JSON.stringify(variables) }) }),
  deleteOne: async <TData extends BaseRecord = BaseRecord, TVariables = Record<string, unknown>>({ resource, id }: DeleteOneParams<TVariables>): Promise<DeleteOneResponse<TData>> => {
    await request<void>(`${apiUrl}/${resource}/${id}`, { method: "DELETE" });
    return { data: { id } as TData };
  },
  custom: async <TData extends BaseRecord = BaseRecord, TQuery = unknown, TPayload = unknown>({ url, method, payload, headers }: CustomParams<TQuery, TPayload>): Promise<CustomResponse<TData>> => ({ data: await request<TData>(url, { method: method.toUpperCase(), body: payload === undefined ? undefined : JSON.stringify(payload), headers }) }),
};
