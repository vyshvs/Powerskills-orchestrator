---
name: agent-sort
description: Sort and organize agent execution results
category: engineering
triggers:
  - sort agents
  - organize results
---

# agent-sort

Sort and organize agent execution results

## Usage

Invoke by typing one of the trigger phrases in chat, or let Claude use automatically for relevant tasks.

## Triggers

- `sort agents`
- `organize results`

## Category

engineering

## Implementation

This skill is implemented in `core/powerskills/skills/agent-sort.js` as part of the PowerSkills framework.
## Provider-neutral execution standard

Apply this skill using tools and APIs that are actually available in the active host. Treat model preferences as capability tiers that the provider resolver maps to an available model. Distinguish verified evidence from assumptions, and report only work that was completed and checked. Do not invent tool output, sources, measurements, or test results. Ask before irreversible or externally visible actions when authorization is missing.