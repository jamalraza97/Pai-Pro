import { create } from "zustand";
import type { Project, Fabric, Pattern, Order, NestResult } from "../types";
import type { UnitSystem } from "../utils/units";

interface AppStore {
  // Current project context
  currentProject: Project | null;
  setCurrentProject: (p: Project | null) => void;

  // Fabrics, patterns, orders for current project
  fabrics: Fabric[];
  setFabrics: (f: Fabric[]) => void;

  patterns: Pattern[];
  setPatterns: (p: Pattern[]) => void;

  orders: Order[];
  setOrders: (o: Order[]) => void;

  // Active nesting result
  nestResult: NestResult | null;
  setNestResult: (r: NestResult | null) => void;

  // Selected order for nesting/canvas
  selectedOrderId: number | null;
  setSelectedOrderId: (id: number | null) => void;

  // Unit system preference
  unitSystem: UnitSystem;
  setUnitSystem: (u: UnitSystem) => void;
}

const savedUnit = (localStorage.getItem("sm_unit") as UnitSystem) ?? "metric";

export const useStore = create<AppStore>((set) => ({
  currentProject: null,
  setCurrentProject: (p) => set({ currentProject: p }),

  fabrics: [],
  setFabrics: (f) => set({ fabrics: f }),

  patterns: [],
  setPatterns: (p) => set({ patterns: p }),

  orders: [],
  setOrders: (o) => set({ orders: o }),

  nestResult: null,
  setNestResult: (r) => set({ nestResult: r }),

  selectedOrderId: null,
  setSelectedOrderId: (id) => set({ selectedOrderId: id }),

  unitSystem: savedUnit,
  setUnitSystem: (u) => {
    localStorage.setItem("sm_unit", u);
    set({ unitSystem: u });
  },
}));
