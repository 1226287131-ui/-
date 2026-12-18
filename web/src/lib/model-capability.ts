import { imageSizePresets, inferMediaRatio, inferMediaScale, mediaRatioOptions, mediaScaleOptions, parseAspectRatio, parsePixelSize, readMediaDimensions } from "@/lib/media-size";
import { useModelCapabilityStore } from "@/stores/use-model-capability-store";

export function getModelCapability(model: string) {
    const separator = model.lastIndexOf("::");
    const modelName = (separator >= 0 ? model.slice(separator + 2) : model).trim();
    const normalizedName = modelName.toLocaleLowerCase();
    return useModelCapabilityStore.getState().models.find((item) => item.model_name.trim().toLocaleLowerCase() === normalizedName);
}

export function getDocumentedModelType(model: string) {
    const capability = getModelCapability(model);
    if (capability?.model_type === "image" || capability?.model_type === "video" || capability?.model_type === "audio" || capability?.model_type === "text") return capability.model_type;
    if (capability?.image_capabilities) return "image";
    if (capability?.duration || capability?.supported_ratios?.length || capability?.supported_resolutions?.length) return "video";
    return undefined;
}

export function imageModelRatios(model: string) {
    const capability = getModelCapability(model);
    const documented = capability?.supported_ratios?.filter(Boolean);
    if (documented?.length) return documented;
    const presetRatios = Array.from(new Set((capability?.image_capabilities?.size_presets || []).map((item) => item.ratio?.trim()).filter((value): value is string => Boolean(value))));
    return presetRatios.length ? presetRatios : mediaRatioOptions.filter((item) => item.value !== "auto").map((item) => item.value);
}

export function imageModelScales(model: string) {
    const capability = getModelCapability(model);
    const presets = capability?.image_capabilities?.size_presets;
    const documented = Array.from(new Set([...(capability?.supported_resolutions || []), ...(presets || []).map((item) => item.resolution || "")].map((value) => value.trim().toLowerCase()).filter(Boolean)));
    return documented.length ? [...documented, "auto"] : mediaScaleOptions;
}

export function imageModelRatio(model: string, size: string) {
    const ratios = imageModelRatios(model);
    if (size.trim().toLowerCase() === "auto") return "auto";
    if (parseAspectRatio(size) && ratios.includes(size)) return size;
    const dimensions = parsePixelSize(size);
    if (!dimensions) return ratios[0] || inferMediaRatio(size);
    return ratios.reduce((best, ratio) => {
        const parsed = parseAspectRatio(ratio);
        const bestParsed = parseAspectRatio(best);
        if (!parsed || !bestParsed) return best;
        const actual = dimensions.width / dimensions.height;
        return Math.abs(parsed.width / parsed.height - actual) < Math.abs(bestParsed.width / bestParsed.height - actual) ? ratio : best;
    }, ratios[0] || inferMediaRatio(size));
}

export function imageModelSize(model: string, scale: string, ratio: string) {
    if (ratio === "auto") return "auto";
    const preset = getModelCapability(model)?.image_capabilities?.size_presets?.find((item) => item.resolution?.toLowerCase() === scale.toLowerCase() && item.ratio === ratio);
    if (preset?.width && preset.height) return `${preset.width}x${preset.height}`;
    if (scale === "auto") return ratio;
    return (imageSizePresets as Record<string, Record<string, string>>)[scale.toLowerCase()]?.[ratio] || `${scale}:${ratio}`;
}

export function imageModelScale(model: string, size: string) {
    const dimensions = parsePixelSize(size);
    const preset = dimensions && getModelCapability(model)?.image_capabilities?.size_presets?.find((item) => item.width === dimensions.width && item.height === dimensions.height);
    return preset?.resolution?.trim().toLowerCase() || inferMediaScale(size);
}

export function imageModelDimensions(model: string, size: string, scale: string, ratio: string) {
    const dimensions = parsePixelSize(size);
    if (dimensions) return dimensions;
    const resolved = imageModelSize(model, scale, ratio);
    return readMediaDimensions(resolved, scale, ratio);
}

export function resolveImageRequestSize(model: string, quality: string | undefined, size: string) {
    if (!size || size.toLowerCase() === "auto") return undefined;
    const preset = getModelCapability(model)?.image_capabilities?.size_presets?.find((item) => item.width && item.height && `${item.width}x${item.height}` === size);
    if (preset?.request_size) return preset.request_size;
    const dimensions = parsePixelSize(size);
    if (dimensions) return `${dimensions.width}x${dimensions.height}`;
    const ratio = parseAspectRatio(size);
    if (ratio) {
        const capability = getModelCapability(model);
        const supportedScales = imageModelScales(model).filter((item) => item !== "auto");
        const qualityScale: Record<string, string> = { low: "1k", standard: "1k", medium: "2k", hd: "2k", high: "4k" };
        const requestedScale = quality && supportedScales.includes(quality.toLowerCase()) ? quality.toLowerCase() : qualityScale[quality?.toLowerCase() || ""];
        const scale = requestedScale && supportedScales.includes(requestedScale)
            ? requestedScale
            : capability?.default_resolution?.toLowerCase() || supportedScales[0] || "1k";
        const matching = getModelCapability(model)?.image_capabilities?.size_presets?.find((item) => item.resolution?.toLowerCase() === scale && item.ratio === size);
        if (matching?.request_size) return matching.request_size;
        if (matching?.width && matching.height) return `${matching.width}x${matching.height}`;
        return imageSizePresets[scale]?.[size] || size;
    }
    return undefined;
}

export function imageModelSizeField(model: string) {
    return getModelCapability(model)?.image_capabilities?.size_field?.trim() || "size";
}

export function imageModelRatioField(model: string) {
    return getModelCapability(model)?.ratio_field?.trim() || "";
}

export function imageModelMaxCount(model: string, fallback = 15) {
    const maximum = getModelCapability(model)?.image_capabilities?.generation_schema?.properties?.n?.maximum;
    return typeof maximum === "number" ? Math.max(1, Math.floor(maximum)) : fallback;
}

export function imageModelMaxReferences(model: string) {
    const maximum = getModelCapability(model)?.reference_limits?.images?.max;
    return typeof maximum === "number" ? maximum : null;
}

export function hasCustomImageSize(model: string) {
    return getModelCapability(model)?.image_capabilities?.size_constraints?.custom_size !== false;
}
