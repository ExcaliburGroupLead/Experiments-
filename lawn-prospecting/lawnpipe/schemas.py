"""JSON Schemas for structured model outputs.

Passed to the Claude API via output_config.format (json_schema), so live
responses are guaranteed to parse. Mock adapters produce the same shapes.
Note: structured outputs reject numeric min/max constraints, so ranges are
described in the prompts and clamped in code instead.
"""

ISSUE_VALUES = [
    "bare_patches",
    "weeds",
    "dead_lawn",
    "dead_beds",
    "no_edging",
    "overgrown",
    "patchy",
    "mulch_needed",
    "other",
]

SCORE_SCHEMA = {
    "type": "object",
    "properties": {
        "score": {"type": "number", "description": "Opportunity 1-10"},
        "confidence": {"type": "number", "description": "0-1"},
        "issues": {
            "type": "array",
            "items": {"type": "string", "enum": ISSUE_VALUES},
            "description": "Visible issues, worst first",
        },
        "kill_reason": {
            "type": "string",
            "enum": [
                "none",
                "pristine",
                "for_sale_sign",
                "no_visible_lawn",
                "non_residential",
            ],
        },
        "obstructed": {"type": "boolean"},
        "front_lawn_sqft_estimate": {"type": "number"},
        "notes": {"type": "string"},
    },
    "required": [
        "score",
        "confidence",
        "issues",
        "kill_reason",
        "obstructed",
        "front_lawn_sqft_estimate",
        "notes",
    ],
    "additionalProperties": False,
}

FRAME_SELECT_SCHEMA = {
    "type": "object",
    "properties": {
        "chosen_index": {
            "type": "integer",
            "description": "0-based index of the best frame, or -1 for none",
        },
        "house_visible": {"type": "boolean"},
        "confidence": {"type": "number"},
        "reason": {"type": "string"},
    },
    "required": ["chosen_index", "house_visible", "confidence", "reason"],
    "additionalProperties": False,
}

JUDGE_SCHEMA = {
    "type": "object",
    "properties": {
        "same_house": {"type": "boolean"},
        "structures_unchanged": {"type": "boolean"},
        "vehicles_unchanged": {"type": "boolean"},
        "realistic": {"type": "boolean"},
        "verdict": {"type": "string", "enum": ["ship", "regen", "drop"]},
        "notes": {"type": "string"},
    },
    "required": [
        "same_house",
        "structures_unchanged",
        "vehicles_unchanged",
        "realistic",
        "verdict",
        "notes",
    ],
    "additionalProperties": False,
}

COPY_SCHEMA = {
    "type": "object",
    "properties": {
        "headline": {"type": "string"},
        "body": {"type": "string"},
        "cta": {"type": "string"},
    },
    "required": ["headline", "body", "cta"],
    "additionalProperties": False,
}
