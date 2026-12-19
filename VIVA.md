# Four-minute demonstration

**0:00–0:40 | Problem.** Show the furnished Design studio. “EvacFlow is a Haskell evacuation simulator. It compares routing policies on the same grid. Simply following the nearest exit may cause a queue, so we compare that with congestion-aware routing.” Furniture and walls occupy blocked cells.

**0:40–1:40 | Run the comparison.** Click Compare routing strategies and wait for Engine ready. Both views begin at tick 0 with the same 100 occupants, all exits open. The alternative is on the left; baseline on the right. Press Play at 2.5×, let the simulation advance for several seconds, and click Show results. “Nearest exit only counts distance. Congestion-aware routing adds a cost to occupied cells and recomputes routes every tick.”

**1:40–2:20 | Explain results.** At tick 120, the earlier benchmark gave 60 evacuated for nearest and 100 for congestion-aware. Confirm those values on the live screen. The alternative finished at tick 99, with 403 rather than 513 conflicts. This result is specific to this scenario, not a universal guarantee.

**2:20–3:10 | Explain Haskell.** Drag the slider to tick 10. Click an occupant or Inspector, then press Next tick. “Each frame is an immutable Haskell state. nextState generates a new state without overwriting the old state. That is why stepping backwards works. The inspector shows before and after.” Show the raw state pair if asked.

**3:10–4:00 | Demonstrate a fork.** Return to Analysis, scrub to tick 30, keep congestion-aware selected, check E1 under Close exits and click Fork at tick 30. “The baseline remains unchanged. At this tick, the new exit restriction changes future movements, not the past.” Show results again. Mention this is an educational model with no physical time calibration, not a real emergency planning tool.

## Likely viva questions

1. **What makes nextState pure?** All inputs, including priority and occupancy, come from its State argument. It returns a new value without reading a clock, file or random generator.
2. **Why n+1?** The initial state is frame zero. Applying nextState n times gives n additional frames.
3. **What is lazy here?** iterate describes an unbounded sequence. take requests a finite prefix. Serializing the run forces the requested frames.
4. **Where are higher-order functions used?** map applies accepted moves, filter selects active IDs, sortOn orders candidates, and foldl resolves conflicts. Function composition combines take and iterate.
5. **Why reverse Dijkstra?** One multi-source field serves all occupants. Breadth-first search would work for equal costs. Positive unequal costs require a weighted shortest-path algorithm.
6. **Can two people occupy the same cell?** Active people start on distinct cells, can propose only vacant destinations and cannot both win one destination. Finished people may share a historical exit coordinate.
7. **Why can someone wait without a conflict?** No vacant downhill neighbour means no proposal. A conflict counts only a proposal lost to another ID.
8. **How does a fork preserve history?** The engine copies the boundary state with revised settings and computes the suffix. The client keeps the original run separately. Identical parameters reconstruct the same prefix.
9. **Why does an unreachable count of zero coexist with remaining people?** Reachability ignores temporary queues. A valid path may take longer than the time horizon.
10. **What does the heatmap measure?** Active occupants in each 3 × 3 neighbourhood. Peak is the running maximum over neighbourhoods centred on active people. Neither measures persons per square metre.
11. **Why no target exit in the inspector?** The field is recomputed each tick and the engine commits only to one step. A target inferred from the eventual exit would misrepresent a current decision.
12. **Can congestion-aware routing be worse?** Yes. Penalties may produce detours and new conflicts. The tick-23 result illustrates why the choice of metric and observation time matters.
13. **What would you validate next?** Compare simulated flows with observed evacuation data, measure sensitivity to cost weights and vary initial distributions before drawing broader conclusions.
