import localforage from "localforage";

import type { ModelCapabilityDocument } from "@/types/model-capability";
import { useModelCapabilityStore } from "@/stores/use-model-capability-store";

const MODEL_CATALOG_URL = "https://docs.kkone.vip/api/models";
const MODEL_CATALOG_CACHE_KEY = "published-models-v1";
const modelCatalogStorage = localforage.createInstance({ name: "infinite-canvas", storeName: "model_capabilities" });

type CachedModelCatalog = { models: ModelCapabilityDocument[]; syncedAt: string };

let initializePromise: Promise<void> | null = null;
let initialRefreshPromise: Promise<number> | null = null;
let refreshPromise: Promise<number> | null = null;

/** Reads the browser cache, then performs one fresh catalog request for this page load. */
export function initializeModelCapabilities() {
    if (!initializePromise) {
        initializePromise = (async () => {
            const cached = await modelCatalogStorage.getItem<CachedModelCatalog>(MODEL_CATALOG_CACHE_KEY).catch(() => null);
            if (cached?.models?.length) useModelCapabilityStore.setState({ models: cached.models, syncedAt: cached.syncedAt });
        })();
        initialRefreshPromise = initializePromise.then(() => refreshModelCapabilities()).catch(() => 0);
    }
    return initializePromise.then(async () => {
        await initialRefreshPromise;
    });
}

export async function refreshModelCapabilities() {
    if (refreshPromise) return refreshPromise;
    useModelCapabilityStore.setState({ refreshing: true, error: "" });
    const request = (async () => {
        try {
            const response = await fetch(MODEL_CATALOG_URL, { cache: "no-store", headers: { Accept: "application/json" } });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const payload = (await response.json()) as { success?: boolean; data?: unknown };
            if (!payload.success || !Array.isArray(payload.data)) throw new Error("模型文档格式无效");
            const models = payload.data.filter(isModelCapabilityDocument);
            if (!models.length) throw new Error("模型文档没有可用模型");
            const syncedAt = new Date().toISOString();
            useModelCapabilityStore.setState({ models, syncedAt });
            await modelCatalogStorage.setItem(MODEL_CATALOG_CACHE_KEY, { models, syncedAt });
            return models.length;
        } catch (error) {
            const message = error instanceof Error ? error.message : "模型文档同步失败";
            useModelCapabilityStore.setState({ error: message });
            throw error;
        } finally {
            useModelCapabilityStore.setState({ refreshing: false });
            refreshPromise = null;
        }
    })();
    refreshPromise = request;
    return request;
}

function isModelCapabilityDocument(value: unknown): value is ModelCapabilityDocument {
    if (!value || typeof value !== "object") return false;
    const model = value as Partial<ModelCapabilityDocument>;
    return typeof model.model_name === "string" && Boolean(model.model_name.trim());
}
