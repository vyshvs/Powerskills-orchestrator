---
name: market-research
description: Conduct market research and analysis
category: research
triggers:
  - market research
  - market analysis
---

# market-research

Conduct market research and analysis

## Usage

Invoke by typing one of the trigger phrases in chat, or let Claude use automatically for relevant tasks.

## Triggers

- `market research`
- `market analysis`

## Category

research

## Implementation

This skill is implemented in `core/powerskills/skills/market-research.js` as part of the PowerSkills framework.
## Provider-neutral execution standard

Apply this skill using tools and APIs that are actually available in the active host. Treat model preferences as capability tiers that the provider resolver maps to an available model. Distinguish verified evidence from assumptions, and report only work that was completed and checked. Do not invent tool output, sources, measurements, or test results. Ask before irreversible or externally visible actions when authorization is missing.