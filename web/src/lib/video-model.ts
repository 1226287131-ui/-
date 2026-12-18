import { getDocumentedModelType, getModelCapability } from "@/lib/model-capability";

export type VideoModelKind = "video-v1" | "video-v2" | "video-v2-fast" | "video-v2-full" | "video-v3" | "grok" | "minimax-h3" | "generic";

export type VideoModelProfile = {
    kind: VideoModelKind;
    seconds: readonly number[];
    secondsMin?: number;
    secondsMax?: number;
    secondsAreDiscrete?: boolean;
    defaultSeconds?: number;
    customDuration?: boolean;
    defaultQuality?: string;
    ratios: readonly string[];
    maxImages: number;
    maxVideos: number;
    maxAudios: number;
    imageMaxBytes: number;
    videoMaxBytes: number;
    audioMaxBytes: number;
    resolution: "fixed" | "selectable" | "quality";
    qualityOptions: readonly string[];
    fixedQuality?: string;
    /** Fixed pixel sizes used by models whose API does not accept aspect ratios. */
    sizes?: readonly string[];
    defaultSize?: string;
    defaultRatio?: string;
};

export const MINIMAX_H3_ASPECT_RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "9:16", "16:9", "21:9"] as const;

export type MiniMaxH3AspectRatio = (typeof MINIMAX_H3_ASPECT_RATIOS)[number];
export const MINIMAX_H3_RESOLUTION_SIZES = ["2K", "4K"] as const;

export const MINIMAX_H3_SIZES_BY_RATIO: Record<MiniMaxH3AspectRatio, readonly string[]> = {
    "1:1": ["640x640", "1024x1024", "1440x1440", ...MINIMAX_H3_RESOLUTION_SIZES],
    "2:3": ["544x800", "832x1248", "1184x1760", ...MINIMAX_H3_RESOLUTION_SIZES],
    "3:2": ["800x544", "1248x832", "1760x1184", ...MINIMAX_H3_RESOLUTION_SIZES],
    "3:4": ["576x736", "896x1184", "1248x1664", ...MINIMAX_H3_RESOLUTION_SIZES],
    "4:3": ["736x576", "1184x896", "1664x1248", ...MINIMAX_H3_RESOLUTION_SIZES],
    "9:16": ["480x864", "768x1376", "1088x1920", ...MINIMAX_H3_RESOLUTION_SIZES],
    "16:9": ["864x480", "1376x768", "1920x1088", ...MINIMAX_H3_RESOLUTION_SIZES],
    "21:9": ["992x416", "1568x672", "2208x960", ...MINIMAX_H3_RESOLUTION_SIZES],
};

export const MINIMAX_H3_ALL_SIZES = Array.from(new Set(MINIMAX_H3_ASPECT_RATIOS.flatMap((ratio) => MINIMAX_H3_SIZES_BY_RATIO[ratio])));

export const MINIMAX_H3_WORKFLOW_IDS = [
    "text-to-video",
    "multi-reference",
    "cf-multi-reference",
] as const;

export type MiniMaxH3WorkflowId = (typeof MINIMAX_H3_WORKFLOW_IDS)[number];

export function isMiniMaxH3ResolutionSize(value: unknown): value is (typeof MINIMAX_H3_RESOLUTION_SIZES)[number] {
    return typeof value === "string" && (MINIMAX_H3_RESOLUTION_SIZES as readonly string[]).includes(value);
}

export function normalizeMiniMaxH3AspectRatio(value: unknown): MiniMaxH3AspectRatio {
    return typeof value === "string" && (MINIMAX_H3_ASPECT_RATIOS as readonly string[]).includes(value) ? value as MiniMaxH3AspectRatio : "16:9";
}

export function inferMiniMaxH3WorkflowId(input: { images: number; size: string }): MiniMaxH3WorkflowId {
    if (!input.images) return "text-to-video";
    return isMiniMaxH3ResolutionSize(input.size) ? "cf-multi-reference" : "multi-reference";
}

export function getMiniMaxH3SizeOptionsForRatio(ratio: string) {
    const normalized = (MINIMAX_H3_ASPECT_RATIOS as readonly string[]).includes(ratio) ? (ratio as MiniMaxH3AspectRatio) : "16:9";
    return Array.from(new Set(MINIMAX_H3_SIZES_BY_RATIO[normalized]));
}

export function getMiniMaxH3AspectRatioForSize(size: string) {
    if (isMiniMaxH3ResolutionSize(size)) return "16:9";
    const match = MINIMAX_H3_ASPECT_RATIOS.find((ratio) => MINIMAX_H3_SIZES_BY_RATIO[ratio].includes(size));
    return match || "16:9";
}

const GENERIC_PROFILE: VideoModelProfile = {
    kind: "generic",
    seconds: [6, 10, 12, 16, 20],
    ratios: ["16:9", "9:16", "1:1"],
    maxImages: 9,
    maxVideos: 3,
    maxAudios: 3,
    imageMaxBytes: 30 * 1024 * 1024,
    videoMaxBytes: 50 * 1024 * 1024,
    audioMaxBytes: 15 * 1024 * 1024,
    resolution: "selectable",
    qualityOptions: [],
};

/** Removes provider display suffixes while keeping the submitted model name unchanged. */
export function normalizeVideoModelName(model: string) {
    const raw = model.trim().toLowerCase();
    const separator = raw.lastIndexOf("::");
    const value = separator >= 0 ? raw.slice(separator + 2) : raw;
    return value.replace(/(?:（限时低价渠道）|\(限时低价渠道\))$/, "").trim();
}

export function isCustomVideoModelName(model: string) {
    const value = normalizeVideoModelName(model);
    return getDocumentedModelType(model) === "video" || getVideoProtocolKind(value) !== "generic";
}

export function getVideoModelProfile(model: string): VideoModelProfile {
    const value = normalizeVideoModelName(model);
    const documentedProfile: VideoModelProfile = {
        ...GENERIC_PROFILE,
        kind: getVideoProtocolKind(value),
        ...(value.includes("minimax-h3") ? { sizes: MINIMAX_H3_ALL_SIZES, defaultSize: "1920x1088", resolution: "fixed" as const, qualityOptions: [] } : {}),
    };
    if (getDocumentedModelType(model) !== "video") return documentedProfile;
    return applyDocumentedVideoCapabilities(model, documentedProfile);
}

function getVideoProtocolKind(model: string): VideoModelKind {
    if (model.includes("video-v1")) return "video-v1";
    if (model === "video-v2-满血兜底版") return "video-v2-full";
    if (model.includes("video-v2-fast")) return "video-v2-fast";
    if (model.includes("video-v2")) return "video-v2";
    if (model.includes("video-v3") || ["wan-3.0", "seedance-2.5", "seedance2.5", "sd-2.5", "sd2.5"].includes(model)) return "video-v3";
    if (model === "muse（按秒计费）") return "video-v3";
    if (model.includes("grok-imagine") && model.includes("video")) return "grok";
    if (model.includes("minimax-h3")) return "minimax-h3";
    return "generic";
}

function applyDocumentedVideoCapabilities(model: string, profile: VideoModelProfile): VideoModelProfile {
    const capability = getModelCapability(model);
    if (!capability || capability.model_type === "image") return profile;

    const documentedResolutions = capability.supported_resolutions?.filter(Boolean);
    const qualityOptions = profile.kind === "minimax-h3" || !documentedResolutions?.length
        ? profile.qualityOptions
        : Array.from(new Set(documentedResolutions.map(normalizeDocumentedResolution)));
    const exactSeconds = capability.notes?.match(/仅支持\s*((?:\d+\s*[、,，]\s*)*\d+)\s*秒/)?.[1]
        ?.split(/[、,，]/)
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isInteger(value) && value > 0);
    const minSeconds = capability.duration?.min_seconds;
    const maxSeconds = capability.duration?.max_seconds;
    const documentedSeconds = [capability.duration?.default_seconds, minSeconds, maxSeconds].find((value): value is number => typeof value === "number");
    const seconds = exactSeconds?.length
        ? exactSeconds
        : typeof minSeconds === "number" && typeof maxSeconds === "number" && maxSeconds >= minSeconds
          ? Array.from({ length: maxSeconds - minSeconds + 1 }, (_, index) => minSeconds + index)
          : documentedSeconds !== undefined ? [documentedSeconds] : profile.seconds;
    const fixedQuality = documentedResolutions?.length === 1 && profile.kind !== "minimax-h3"
        ? normalizeDocumentedResolution(documentedResolutions[0])
        : profile.fixedQuality;
    const documentedH3Resolutions = new Set((documentedResolutions || []).map(normalizeDocumentedResolution));
    const sizes = profile.kind === "minimax-h3" && documentedResolutions?.length
        ? profile.sizes?.filter((size) => {
            if (size === "2K" || size === "4K") return documentedH3Resolutions.has(size);
            return MINIMAX_H3_ASPECT_RATIOS.some((ratio) => {
                const index = getMiniMaxH3SizeOptionsForRatio(ratio).indexOf(size);
                if (index < 0) return false;
                return documentedH3Resolutions.has(["480P", "768P", "1080P"][index] || "");
            });
        })
        : profile.sizes;

    return {
        ...profile,
        ...(sizes ? { sizes } : {}),
        ratios: capability.supported_ratios?.length ? capability.supported_ratios : profile.ratios,
        defaultRatio: capability.default_ratio || profile.defaultRatio,
        seconds,
        ...(typeof minSeconds === "number" ? { secondsMin: minSeconds } : {}),
        ...(typeof maxSeconds === "number" ? { secondsMax: maxSeconds } : {}),
        ...(typeof capability.duration?.default_seconds === "number" ? { defaultSeconds: capability.duration.default_seconds } : {}),
        customDuration: !exactSeconds?.length && typeof minSeconds === "number" && typeof maxSeconds === "number" && maxSeconds > minSeconds,
        ...(exactSeconds?.length ? { secondsAreDiscrete: true } : {}),
        ...(capability.default_resolution ? { defaultQuality: normalizeDocumentedResolution(capability.default_resolution) } : {}),
        ...(typeof capability.reference_limits?.images?.max === "number" ? { maxImages: capability.reference_limits.images.max } : {}),
        ...(typeof capability.reference_limits?.videos?.max === "number" ? { maxVideos: capability.reference_limits.videos.max } : {}),
        ...(typeof capability.reference_limits?.audios?.max === "number" ? { maxAudios: capability.reference_limits.audios.max } : {}),
        ...(qualityOptions.length ? { qualityOptions, resolution: qualityOptions.length === 1 ? "fixed" : "selectable", fixedQuality } : {}),
    };
}

function normalizeDocumentedResolution(value: string) {
    return /^\d+p$/i.test(value) ? value.toLowerCase() : value.toUpperCase();
}

export function isVideoV2ModelKind(kind: VideoModelKind) {
    return kind === "video-v2" || kind === "video-v2-fast";
}

export function normalizeVideoSecondsForModel(model: string, value: string | number) {
    const profile = getVideoModelProfile(model);
    const requested = Number(value);
    if (profile.secondsAreDiscrete) return String(Number.isFinite(requested) && profile.seconds.includes(Math.floor(requested)) ? Math.floor(requested) : profile.seconds[0] ?? profile.defaultSeconds ?? 6);
    if (Number.isFinite(requested) && profile.secondsMin !== undefined && profile.secondsMax !== undefined) {
        return String(Math.min(profile.secondsMax, Math.max(profile.secondsMin, Math.floor(requested))));
    }
    if (Number.isFinite(requested) && profile.seconds.includes(Math.floor(requested))) return String(Math.floor(requested));
    const fallback = profile.defaultSeconds ?? profile.secondsMin ?? profile.seconds[0] ?? 6;
    return String(fallback);
}

export function normalizeVideoRatioForModel(model: string, value: string) {
    const profile = getVideoModelProfile(model);
    if (profile.ratios.includes(value)) return value;
    const match = String(value || "").match(/^(\d+)x(\d+)$/);
    if (match) {
        const ratio = Number(match[1]) / Number(match[2]);
        const ratios = profile.ratios
            .filter((item) => /^\d+:\d+$/.test(item))
            .map((item) => {
                const [width, height] = item.split(":").map(Number);
                return { item, ratio: width / height };
            });
        if (ratios.length)
            return ratios.reduce(
            (best, item) => {
                return Math.abs(item.ratio - ratio) < Math.abs(best.ratio - ratio) ? item : best;
            },
            ratios.find((item) => item.item === profile.defaultRatio) || ratios[0],
        ).item;
    }
    return profile.defaultRatio || profile.ratios[0] || "16:9";
}

export function normalizeVideoSizeForModel(model: string, value: string) {
    const profile = getVideoModelProfile(model);
    if (profile.sizes?.length) {
        const requested = String(value || "").trim();
        if (profile.sizes.includes(requested)) return requested;
        const match = requested.match(/^(\d+)[x:](\d+)$/);
        if (match) {
            const requestedRatio = Number(match[1]) / Number(match[2]);
            return profile.sizes.reduce(
                (best, item) => {
                    const [width, height] = item.split("x").map(Number);
                    const ratio = width / height;
                    return Math.abs(ratio - requestedRatio) < Math.abs(best.ratio - requestedRatio) ? { item, ratio } : best;
                },
                { item: profile.defaultSize || profile.sizes[0], ratio: 16 / 9 },
            ).item;
        }
        return profile.defaultSize || profile.sizes[0];
    }
    return normalizeVideoRatioForModel(model, value);
}

export function normalizeVideoQualityForModel(model: string, value: string) {
    const profile = getVideoModelProfile(model);
    if (profile.fixedQuality) return profile.fixedQuality;
    const normalized = String(value || "").trim().toLowerCase().replace(/p$/, "");
    const requested = /^\d+$/.test(normalized) ? `${normalized}p` : normalized;
    if (profile.qualityOptions.includes(requested)) return requested;
    return profile.defaultQuality || profile.qualityOptions[0] || value;
}

export function normalizeVideoQualityForReferences(model: string, value: string, _imageCount = 0) {
    return normalizeVideoQualityForModel(model, value);
}

export function normalizeVideoSettingsForModel(model: string, settings: { seconds: string; size: string; quality: string }) {
    const profile = getVideoModelProfile(model);
    if (profile.kind === "generic" && !getModelCapability(model)) return settings;
    return {
        seconds: normalizeVideoSecondsForModel(model, settings.seconds),
        size: normalizeVideoSizeForModel(model, settings.size),
        quality: normalizeVideoQualityForModel(model, settings.quality),
    };
}

export function videoModelSupports(model: string, kind: "image" | "video" | "audio") {
    const profile = getVideoModelProfile(model);
    if (kind === "image") return profile.maxImages > 0;
    if (kind === "video") return profile.maxVideos > 0;
    return profile.maxAudios > 0;
}

export function videoModelUsesPublicMediaUrls(model: string) {
    const kind = getVideoModelProfile(model).kind;
    return kind === "video-v1" || isVideoV2ModelKind(kind) || kind === "video-v2-full" || kind === "video-v3" || kind === "minimax-h3";
}
