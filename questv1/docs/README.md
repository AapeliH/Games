# Action RPG — Design & Development Pack

This folder contains the current design decisions, technical architecture proposal, combat specification, and instructions for an AI coding agent.

## Documents
- `GAME_DESIGN.md` — game concept, player experience, systems, and confirmed decisions.
- `ARCHITECTURE.md` — proposed Godot project structure and system boundaries.
- `COMBAT_SYSTEM.md` — combat rules, two attack slots, weapons, spells, blocking, and enemy integration.
- `UI_UX.md` — controller layout and HUD specification.
- `AI_BUILD_INSTRUCTIONS.md` — working agreement and milestone plan for an AI coding agent.
- `PROJECT_STATUS.md` — confirmed decisions, proposals, and unresolved questions.

## Important status note
This is a living design document, not a claim that every system has been finalized. Confirmed decisions are distinguished from recommendations and open questions. Where a rule is not yet decided, the implementation should remain data-driven and easy to change.

## Current technical direction
The recommended engine is **Godot 4 with GDScript**, initially targeting browser builds, with Android and Linux/Raspberry Pi considered follow-on targets. This is a recommendation rather than a final locked decision. Validate the chosen Godot version, renderer, browser export requirements, and target Raspberry Pi model before committing to platform-specific implementation.
