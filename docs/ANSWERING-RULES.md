# Response and verification rules

## Route every enquiry

Use the automatic PowerSkills orchestrator entry point for all user enquiries. Identify the task, match it to an available skill, and select an agent only when specialization is useful. If no catalog entry fits, answer with the active host's available tools.

## Select capability and provider

Choose a `fast`, `balanced`, or `reasoning` model tier based on task complexity. Resolve it to a concrete model only from configured provider availability. Otherwise inherit the host model. Do not assume a model, tool, or provider is available from its name alone.

## Use memory carefully

Read relevant memory when it is available. Do not require a memory file or store every interaction. Persist only useful, durable context when requested or required by an established workflow. Never store credentials or unnecessary personal information.

## Do the work

For coding tasks, inspect project instructions and existing code before editing. For research, use source evidence. For generated outputs, verify the result with a practical check. Follow user constraints and preserve existing safeguards.

## Report accurately

Separate observed facts from assumptions. State what was completed and what was checked. Do not invent sources, measurements, tool output, or success states. If the host cannot invoke a selected capability or perform a requested verification, say what was unavailable and provide the best supported result.
