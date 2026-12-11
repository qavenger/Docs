---
name: wf-mod-authoring
description: Author, dry-run validate, balance-check, and hot-reload WebGPU_PhysicalWorldDemo `.wfmod.json` packs and self-contained external `mods/<id>/` directories via WF.ModAPI and the local Live Bridge Server.
---

# WebGPU Physical World Demo — Cindy Mod Authoring Skill (`wf-mod-authoring`)

Use this skill whenever the user asks to create, edit, balance, validate, or hot-reload a Mod for `WebGPU_PhysicalWorldDemo` (custom weapons, armor, affixes, Mecha chassis/torso/core/shoulder/arm/back parts, VFX chains, custom SVG icons, or declarative 3D meshes).

## 1. Single-Source-of-Truth File Convention

- **Data-driven Mods (default, zero arbitrary JS eval)**: Save directly as
  `F:\Docs\WebGPU_PhysicalWorldDemo\assets\custom\mods\<modId>.wfmod.json`
  following `protocol: "wf-mod-ops/v1"`.
- **Full Code + Custom 3D Mesh + Custom UI Mods**: Create a self-contained directory
  `F:\Docs\WebGPU_PhysicalWorldDemo\mods\<modId>\` with `mod.json`, `entry.js`, `assets/`, `ui/`, `vfx/`, `logic/` and register it in `mods/index.js` (refer to `mods/war-titan-legion/` for the canonical template; **never** add Mod-specific references into engine core files!).

## 2. Capability Discovery (Never Hallucinate IDs)

Before authoring a pack, inspect the live engine schema via:

```bash
node F:/Docs/WebGPU_PhysicalWorldDemo/mod-studio/validate-mod.mjs --capabilities
```

This prints exact legal enums (`supportedOps`, `vfxKinds`, `mecha.slots`, `mecha.torsoSkillIds`, `equipment.slots`, `equipment.rarities`, `equipment.vfxAuras`, `safetyBudgets`).

## 3. Mandatory Dry-Run Validation & 60 FPS Safety Budget Gate

After writing or editing any `.wfmod.json` file, **always** run:

```bash
node F:/Docs/WebGPU_PhysicalWorldDemo/mod-studio/validate-mod.mjs F:/Docs/WebGPU_PhysicalWorldDemo/assets/custom/mods/<modId>.wfmod.json
```

Verify that:
- `ok === true` and `errors.length === 0`
- `budgetReport.within60FpsBudget === true`
- No `eval`, `new Function`, or `<script>` inside SVG icons (sanitized automatically by `WF.ModAPI`).

If validation fails, fix the reported `errors[].path` using `errors[].suggestion` and re-run until `ok: true`.

## 4. Live Hot-Reload & Visual Fine-Tuning Loop

1. When the local bridge (`node mod-studio/bridge-server.mjs`) is running:
   - Writing any valid `.wfmod.json` into `assets/custom/mods/` (or `POST http://127.0.0.1:8765/api/mods/save`) automatically broadcasts an SSE `mod-updated` event that hot-reloads the running WebGPU 3D game in milliseconds.
   - The user can also open `http://127.0.0.1:8765/mod-studio/index.html` to tweak sliders/VFX timelines visually; saving writes back to the exact same `.wfmod.json` file so Cindy reads the user's latest edits on the next turn.
2. In offline/static mode (`file://`), the user can import the generated `.wfmod.json` inside the in-game `📦 Mod` panel or open `mod-studio/index.html` and click `🚀 热推送至主游戏` (uses `BroadcastChannel('wf-mod-bridge')`).

## 5. Supported Declarative Ops (`wf-mod-ops/v1`)

- `registerIcon`: `{ op: "registerIcon", data: { id: "mod:<ns>:<name>", svg: "<svg ...>...</svg>" } }`
- `registerMesh`: `{ op: "registerMesh", data: { id: "mod:<ns>:<name>", primitives: [{ type: "box"|"frustum"|"limb"|"blob", ... }] } }` (max 32 primitives)
- `registerVfxChain`: `{ op: "registerVfxChain", data: { id: "mod:<ns>:<name>", name: "...", steps: [{ kind, delay, radius, dmgScale, force, rgb }] } }` (max 5 steps)
- `upsertItem`: `{ op: "upsertItem", data: { id, name, slot, rarity, weaponKey?, vfxAura?, sockets?, stats?, desc } }`
- `registerAffix` / `blockAffix` / `unblockAffix` / `blockAffixTag`
- `registerMechaPart`: `{ op: "registerMechaPart", slot: "legs"|"torso"|"core"|"shoulder"|"back"|"arms", data: { id, name, ... } }`
- `setCharacterBase`: `{ op: "setCharacterBase", data: { moveSpeed?, castMovePenalty?, weaponChargePenalty? } }`
