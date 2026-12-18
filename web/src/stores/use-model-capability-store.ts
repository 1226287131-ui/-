import { create } from "zustand";

import type { ModelCapabilityDocument } from "@/types/model-capability";

type ModelCapabilityState = {
    models: ModelCapabilityDocument[];
    syncedAt: string;
    refreshing: boolean;
    error: string;
};

export const useModelCapabilityStore = create<ModelCapabilityState>()(() => ({ models: [], syncedAt: "", refreshing: false, error: "" }));
