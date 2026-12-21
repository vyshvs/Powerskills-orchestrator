---
name: documentation-lookup
description: Search and reference documentation
category: engineering
triggers:
  - docs
  - documentation
  - lookup
---

# documentation-lookup

Search and reference documentation

## Usage

Invoke by typing one of the trigger phrases in chat, or let Claude use automatically for relevant tasks.

## Triggers

- `docs`
- `documentation`
- `lookup`

## Category

engineering

## Implementation

This skill is implemented in `core/powerskills/skills/documentation-lookup.js` as part of the PowerSkills framework.
## Provider-neutral execution standard

Apply this skill using tools and APIs that are actually available in the active host. Treat model preferences as capability tiers that the provider resolver maps to an available model. Distinguish verified evidence from assumptions, and report only work that was completed and checked. Do not invent tool output, sources, measurements, or test results. Ask before irreversible or externally visible actions when authorization is missing.