---
name: video-creation
description: Create and edit video content
category: engineering
triggers:
  - video
  - create video
---

# video-creation

Create and edit video content

## Usage

Invoke by typing one of the trigger phrases in chat, or let Claude use automatically for relevant tasks.

## Triggers

- `video`
- `create video`

## Category

engineering

## Implementation

This skill is implemented in `core/powerskills/skills/video-creation.js` as part of the PowerSkills framework.
## Provider-neutral execution standard

Apply this skill using tools and APIs that are actually available in the active host. Treat model preferences as capability tiers that the provider resolver maps to an available model. Distinguish verified evidence from assumptions, and report only work that was completed and checked. Do not invent tool output, sources, measurements, or test results. Ask before irreversible or externally visible actions when authorization is missing.