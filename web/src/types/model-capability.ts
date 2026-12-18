export type ModelImageSizePreset = {
    resolution?: string | null;
    ratio?: string | null;
    width?: number | null;
    height?: number | null;
    request_size?: string | null;
};

export type ModelCapabilityDocument = {
    model_name: string;
    model_type?: string | null;
    ratio_field?: string | null;
    default_ratio?: string | null;
    supported_ratios?: string[] | null;
    default_resolution?: string | null;
    supported_resolutions?: string[] | null;
    duration?: { min_seconds?: number | null; max_seconds?: number | null; default_seconds?: number | null } | null;
    notes?: string | null;
    reference_limits?: {
        images?: { min?: number | null; max?: number | null } | null;
        videos?: { min?: number | null; max?: number | null } | null;
        audios?: { min?: number | null; max?: number | null } | null;
    } | null;
    image_capabilities?: {
        protocol?: string | null;
        generation_endpoint?: string | null;
        edit_endpoint?: string | null;
        size_field?: string | null;
        size_presets?: ModelImageSizePreset[] | null;
        size_constraints?: { custom_size?: boolean | null } | null;
        generation_schema?: { properties?: Record<string, { maximum?: number | null; [key: string]: unknown } | null> | null; [key: string]: unknown } | null;
        edit_schema?: Record<string, unknown> | null;
    } | null;
    video_capabilities?: {
        generation_endpoint?: string | null;
        generation_method?: string | null;
        generation_content_type?: string | null;
    } | null;
};
