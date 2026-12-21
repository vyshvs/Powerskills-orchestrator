---
name: investor-outreach
description: Investor outreach and pitch preparation
category: architecture
triggers:
  - investor
  - pitch
  - fundraising
---

# investor-outreach

Investor outreach and pitch preparation

## Usage

Invoke by typing one of the trigger phrases in chat, or let Claude use automatically for relevant tasks.

## Triggers

- `investor`
- `pitch`
- `fundraising`

## Category

architecture

## Implementation

This skill is implemented in `core/powerskills/skills/investor-outreach.js` as part of the PowerSkills framework.
## Provider-neutral execution standard

Apply this skill using tools and APIs that are actually available in the active host. Treat model preferences as capability tiers that the provider resolver maps to an available model. Distinguish verified evidence from assumptions, and report only work that was completed and checked. Do not invent tool output, sources, measurements, or test results. Ask before irreversible or externally visible actions when authorization is missing.