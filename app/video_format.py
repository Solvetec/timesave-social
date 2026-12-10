"""Shared bounds for non-studio video imports."""


def import_scale_filter(short_edge=1080, long_edge=1920):
    """Fit landscape, portrait or square without enlarging the input."""
    return (
        f"scale=w='min(iw,if(gte(iw,ih),{long_edge},{short_edge}))':"
        f"h='min(ih,if(gte(iw,ih),{short_edge},{long_edge}))':"
        'force_original_aspect_ratio=decrease:force_divisible_by=2'
    )
