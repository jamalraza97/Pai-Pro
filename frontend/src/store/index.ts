/**
 * Self-contained app store with localStorage persistence.
 * No backend required — all data lives in the browser.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Project, Fabric, Pattern, Order, NestResult, OrderPatternOut } from "../types";
import type { UnitSystem } from "../utils/units";

// ─── helpers ──────────────────────────────────────────────────────────────────

const now = () => new Date().toISOString();
let _idSeed = Date.now();
const nextId = () => ++_idSeed;

// ─── store interface ───────────────────────────────────────────────────────────

interface AppStore {
  // ── persisted data ──────────────────────────────────────────────────────────
  projects: Project[];
  fabrics:  Fabric[];
  patterns: Pattern[];
  orders:   Order[];

  // ── UI / transient ──────────────────────────────────────────────────────────
  currentProject: Project | null;
  setCurrentProject: (p: Project | null) => void;

  nestResult: NestResult | null;
  setNestResult: (r: NestResult | null) => void;

  unitSystem: UnitSystem;
  setUnitSystem: (u: UnitSystem) => void;

  // ── project CRUD ────────────────────────────────────────────────────────────
  createProject: (data: Pick<Project, "name" | "description_en" | "description_zh">) => Project;
  updateProject: (id: number, data: Partial<Project>) => void;
  deleteProject:  (id: number) => void;

  // ── fabric CRUD ─────────────────────────────────────────────────────────────
  addFabric:    (data: Omit<Fabric, "id" | "created_at">) => Fabric;
  updateFabric: (id: number, data: Partial<Fabric>) => void;
  deleteFabric: (id: number) => void;

  // ── pattern CRUD ────────────────────────────────────────────────────────────
  addPattern:    (data: Omit<Pattern, "id" | "created_at">) => Pattern;
  updatePattern: (id: number, data: Partial<Pattern>) => void;
  deletePattern: (id: number) => void;

  // ── order CRUD ──────────────────────────────────────────────────────────────
  addOrder:    (projectId: number, data: OrderInput) => Order;
  updateOrder: (id: number, data: OrderInput) => void;
  deleteOrder: (id: number) => void;

  // ── derived selectors ────────────────────────────────────────────────────────
  getFabrics:  (projectId: number) => Fabric[];
  getPatterns: (projectId: number) => Pattern[];
  getOrders:   (projectId: number) => Order[];
  getProject:  (id: number) => Project | undefined;
}

// Raw order input from the form
export interface OrderInput {
  name:              string;
  fabric_id:         number;
  batch_size:        number;
  roll_length_cap_m?: number;
  patterns:          Array<{ pattern_id: number; qty_override?: number }>;
}

// ─── helper: expand order_patterns with full Pattern objects ──────────────────

function expandOrder(
  raw: Omit<Order, "order_patterns"> & { _rawPatterns: Array<{ pattern_id: number; qty_override?: number }> },
  allPatterns: Pattern[],
): Order {
  const order_patterns: OrderPatternOut[] = raw._rawPatterns.map((op, i) => {
    const pattern = allPatterns.find((p) => p.id === op.pattern_id)!;
    return {
      id:           raw.id * 1000 + i,
      pattern_id:   op.pattern_id,
      qty_override: op.qty_override,
      pattern,
    };
  });
  const { _rawPatterns: _rp, ...rest } = raw as typeof raw & { _rawPatterns: unknown };
  void _rp;
  return { ...rest, order_patterns } as Order;
}

// ─── create store ─────────────────────────────────────────────────────────────

export const useStore = create<AppStore>()(
  persist(
    (set, get) => ({
      // ── state ────────────────────────────────────────────────────────────────
      projects: [],
      fabrics:  [],
      patterns: [],
      orders:   [],

      currentProject: null,
      nestResult:     null,
      unitSystem:     "metric",

      // ── setters ──────────────────────────────────────────────────────────────
      setCurrentProject: (p)  => set({ currentProject: p }),
      setNestResult:     (r)  => set({ nestResult: r }),
      setUnitSystem: (u) => {
        localStorage.setItem("sm_unit", u);
        set({ unitSystem: u });
      },

      // ── project CRUD ─────────────────────────────────────────────────────────
      createProject: (data) => {
        const project: Project = {
          id:             nextId(),
          name:           data.name,
          description_en: data.description_en ?? "",
          description_zh: data.description_zh ?? "",
          created_at:     now(),
          updated_at:     now(),
        };
        set((s) => ({ projects: [...s.projects, project] }));
        return project;
      },

      updateProject: (id, data) =>
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === id ? { ...p, ...data, updated_at: now() } : p
          ),
          currentProject:
            s.currentProject?.id === id
              ? { ...s.currentProject, ...data, updated_at: now() }
              : s.currentProject,
        })),

      deleteProject: (id) =>
        set((s) => ({
          projects: s.projects.filter((p) => p.id !== id),
          fabrics:  s.fabrics.filter((f) => f.project_id !== id),
          patterns: s.patterns.filter((p) => p.project_id !== id),
          orders:   s.orders.filter((o) => o.project_id !== id),
          currentProject: s.currentProject?.id === id ? null : s.currentProject,
        })),

      // ── fabric CRUD ──────────────────────────────────────────────────────────
      addFabric: (data) => {
        const fabric: Fabric = { ...data, id: nextId(), created_at: now() };
        set((s) => ({ fabrics: [...s.fabrics, fabric] }));
        return fabric;
      },

      updateFabric: (id, data) =>
        set((s) => ({ fabrics: s.fabrics.map((f) => (f.id === id ? { ...f, ...data } : f)) })),

      deleteFabric: (id) =>
        set((s) => ({ fabrics: s.fabrics.filter((f) => f.id !== id) })),

      // ── pattern CRUD ─────────────────────────────────────────────────────────
      addPattern: (data) => {
        const pattern: Pattern = { ...data, id: nextId(), created_at: now() };
        set((s) => ({ patterns: [...s.patterns, pattern] }));
        return pattern;
      },

      updatePattern: (id, data) =>
        set((s) => ({
          patterns: s.patterns.map((p) => (p.id === id ? { ...p, ...data } : p)),
        })),

      deletePattern: (id) =>
        set((s) => ({ patterns: s.patterns.filter((p) => p.id !== id) })),

      // ── order CRUD ───────────────────────────────────────────────────────────
      addOrder: (projectId, input) => {
        const id = nextId();
        const raw = {
          id,
          project_id:       projectId,
          name:             input.name,
          fabric_id:        input.fabric_id,
          batch_size:       input.batch_size,
          roll_length_cap_m: input.roll_length_cap_m,
          created_at:       now(),
          _rawPatterns:     input.patterns,
        };
        const allPatterns = get().patterns;
        const order = expandOrder(raw, allPatterns);
        set((s) => ({ orders: [...s.orders, order] }));
        return order;
      },

      updateOrder: (id, input) => {
        const allPatterns = get().patterns;
        set((s) => ({
          orders: s.orders.map((o) => {
            if (o.id !== id) return o;
            const raw = {
              id,
              project_id:        o.project_id,
              name:              input.name,
              fabric_id:         input.fabric_id,
              batch_size:        input.batch_size,
              roll_length_cap_m: input.roll_length_cap_m,
              created_at:        o.created_at,
              _rawPatterns:      input.patterns,
            };
            return expandOrder(raw, allPatterns);
          }),
        }));
      },

      deleteOrder: (id) =>
        set((s) => ({ orders: s.orders.filter((o) => o.id !== id) })),

      // ── selectors ────────────────────────────────────────────────────────────
      getFabrics:  (pid) => get().fabrics.filter((f) => f.project_id === pid),
      getPatterns: (pid) => get().patterns.filter((p) => p.project_id === pid),
      getOrders:   (pid) => get().orders.filter((o) => o.project_id === pid),
      getProject:  (id)  => get().projects.find((p) => p.id === id),
    }),

    // ── persistence config ────────────────────────────────────────────────────
    {
      name: "smart-marker-v1",
      // Only persist the data; not transient UI state
      partialize: (s) => ({
        projects:   s.projects,
        fabrics:    s.fabrics,
        patterns:   s.patterns,
        orders:     s.orders,
        unitSystem: s.unitSystem,
      }),
    },
  ),
);
