import { apiRequest } from "./apiClient";
import type { Package } from "../../types";

export interface ServiceCategory {
  id: number;
  name: string;
  description?: string;
}

export const catalogService = {
  getPackages: () =>
    apiRequest<Package[]>("/packages", { method: "GET" }),

  getServices: () =>
    apiRequest<ServiceCategory[]>("/services", { method: "GET" }),
};

