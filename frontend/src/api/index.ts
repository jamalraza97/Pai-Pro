import client from "./client";
import type { Project, Fabric, Pattern, Order, NestResult, MarkerRun } from "../types";

// ── Projects ──────────────────────────────────────────────────────────────

export const getProjects = () => client.get<Project[]>("/projects/").then((r) => r.data);
export const getProject = (id: number) => client.get<Project>(`/projects/${id}`).then((r) => r.data);
export const createProject = (data: Partial<Project>) => client.post<Project>("/projects/", data).then((r) => r.data);
export const updateProject = (id: number, data: Partial<Project>) => client.put<Project>(`/projects/${id}`, data).then((r) => r.data);
export const deleteProject = (id: number) => client.delete(`/projects/${id}`);

// ── Fabrics ───────────────────────────────────────────────────────────────

export const getFabrics = (projectId: number) => client.get<Fabric[]>("/fabrics/", { params: { project_id: projectId } }).then((r) => r.data);
export const createFabric = (data: Partial<Fabric>) => client.post<Fabric>("/fabrics/", data).then((r) => r.data);
export const updateFabric = (id: number, data: Partial<Fabric>) => client.put<Fabric>(`/fabrics/${id}`, data).then((r) => r.data);
export const deleteFabric = (id: number) => client.delete(`/fabrics/${id}`);

// ── Patterns ──────────────────────────────────────────────────────────────

export const getPatterns = (projectId: number) => client.get<Pattern[]>("/patterns/", { params: { project_id: projectId } }).then((r) => r.data);
export const createPattern = (data: Partial<Pattern>) => client.post<Pattern>("/patterns/", data).then((r) => r.data);
export const updatePattern = (id: number, data: Partial<Pattern>) => client.put<Pattern>(`/patterns/${id}`, data).then((r) => r.data);
export const deletePattern = (id: number) => client.delete(`/patterns/${id}`);

export const importDxf = (file: File) => {
  const form = new FormData();
  form.append("file", file);
  return client.post<{ polygon_json: [number, number][]; area_cm2: number }>("/patterns/import-dxf", form, {
    headers: { "Content-Type": "multipart/form-data" },
  }).then((r) => r.data);
};

// ── Orders ────────────────────────────────────────────────────────────────

export const getOrders = (projectId: number) => client.get<Order[]>("/orders/", { params: { project_id: projectId } }).then((r) => r.data);
export const getOrder = (id: number) => client.get<Order>(`/orders/${id}`).then((r) => r.data);
export const createOrder = (data: object) => client.post<Order>("/orders/", data).then((r) => r.data);
export const updateOrder = (id: number, data: object) => client.put<Order>(`/orders/${id}`, data).then((r) => r.data);
export const deleteOrder = (id: number) => client.delete(`/orders/${id}`);

// ── Nesting ───────────────────────────────────────────────────────────────

export const runNesting = (orderId: number, useAnnealing = true, maxIterations = 500) =>
  client.post<NestResult>("/nest/", { order_id: orderId, use_annealing: useAnnealing, max_iterations: maxIterations }).then((r) => r.data);

export const getNestRuns = (orderId: number) =>
  client.get<MarkerRun[]>(`/nest/runs/${orderId}`).then((r) => r.data);

// ── Export ────────────────────────────────────────────────────────────────

export const exportBomUrl = (runId: number, lang: string) => `/api/export/bom/${runId}?lang=${lang}`;
export const exportPdfUrl = (runId: number, lang: string) => `/api/export/marker-pdf/${runId}?lang=${lang}`;
