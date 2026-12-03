# Mochex drawing tools (draft)

## Goal

Extend the unified Futures chart's drawing rail toward the original Mochex Charts and TradingView workflow. Existing rectangles, trend lines, rays, paths, Fibonacci, and risk/reward drawings remain usable. POI alerts are outside this task.

## Behavior

- Add horizontal and vertical lines, ellipse, text note, brush, Gann box, date range, fixed range volume profile, long position, and short position to the active chart pane. Drawings persist per symbol with the existing local browser storage. The fixed range profile reuses Mochex Charts' volume distribution calculation and displays POC, VAH, and VAL.
- The rail orders related tools and shows the active tool. The Object Tree lists each new drawing; selected objects can be recolored, duplicated, moved, or deleted.
- Undo and redo restore previous saved drawing states. Lock prevents drawing edits and new drawings. Hide temporarily removes drawing visuals without deleting saved data.
- Magnet mode snaps nearby pointer positions to candle OHLC values. Text notes are entered in the side panel before placement; two-point tools use two clicks; brush uses a drag.
- Fibonacci extension uses three clicks: start, end of the measured leg, and extension origin.
- Drawing tools do not submit trades or create alerts.

## Acceptance

1. Each new tool creates the expected chart-anchored object from mouse input and survives a reload.
2. Pane switching routes tools to the active pane. Lock, hide, undo, redo, and clear reflect state in the UI.
3. Focused drawing-state tests, full unit suite, typecheck, production build, and signed-in browser interaction pass.

## Verification (2026-12-03)

- Full suite: 18 files, 110 tests passed. TypeScript passed. Host production build passed; the final Docker production build and restart passed.
- Signed-in browser: placed horizontal line and text, verified undo/redo and horizontal-line persistence after reload; tested lock/hide; placed ellipse, short position, brush, vertical line, three-point Fibonacci extension, Gann box, date range, and fixed range volume profile. Profile displayed horizontal buckets and POC/VAH/VAL; a drag followed by two undo actions restored the original drawing count.
- Removed test objects using undo/delete and preserved the existing trend line.
- This provides the Mochex drawing tool families through the unified renderer. It does not embed TradingView's commercial drawing library. New basic objects support movement, selection, color, duplicate, and delete; independent endpoint/size editing remains limited to the pre-existing rectangle, path, trend line, Fibonacci, and position tools. Undo history is capped at 50 states and resets on remount.
