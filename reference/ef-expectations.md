# Pariveda Expectations Framework 4.0 — what A2, M1, and M2 look like on this case

Source: EF 4.0 workbook (feedback-coach skill, `references/ef4/{A2,M1,M2}.md`). Quoted stage text is the framework's own. There is no EP literally named "Architect" in EF 4.0; the closest Innovator EPs are Elegant and Sustainable Solutions, Models and Frameworks, and Patterns and Principles. This file is the calibration source for every rubric and every grill-question answer ladder.

## Calibration terms (framework glossary)

- **Beginner**: works on their own from instructions someone else provided, with some sense of when to use which.
- **Competent**: develops their own rules for what is and isn't relevant and applies different instruction sets accordingly.
- **Proficient**: intuitive sense of what the right goal is in context, still has to work out how to get there.
- **Consistent**: reliable across situations and time, roughly 80 to 95% of the time.

The A2 → M1 jump is small on paper. On most Innovator EPs the stage does not change. What changes is that M1 must be *consistent* and must be able to *say why*. That is exactly what the panel tests.

## The EPs the analytical case exercises

| EP | A2 | M1 | M2 |
|---|---|---|---|
| Analytical Thinking | Stage 2, Competent | Stage 2, Competent | Stage 2, Proficient |
| Problem Diagnosis | Stage 2, Proficient | Stage 2, Proficient | **Stage 3, Beginner** |
| Elegant and Sustainable Solutions | Stage 2, Beginner | Stage 2, **Competent** | Stage 2, Competent |
| Models and Frameworks | Stage 2, Proficient | Stage 2, Proficient | **Stage 3, Beginner** |
| Systems Thinking | Stage 1, Proficient | **Stage 2, Beginner** | Stage 2, Competent |
| Patterns and Principles | Stage 2, Competent | Stage 2, Competent | Stage 2, Proficient |
| Points of View | Stage 2, Competent | Stage 2, Competent | Stage 2, Proficient |
| Effective Writing | Stage 2, Proficient | **Stage 3, Beginner** | Stage 3, Competent |

### Analytical Thinking (Stage 2)
"Better grasps analytical methods and uses tools like SWOT, root cause analysis, logical frameworks, Fermi decomposition, the reversal paradoxes, etc. more confidently. Tackles more complicated, ambiguous problems. May still need assistance framing and deconstructing problems effectively. Identifies patterns and relationships on their own as well as expanding their sense for weak signals and anomalies, and integrates them into testable hypotheses. Begins to understand the natural human traps of sensemaking - making sense where it isn't / finding patterns where there are none."

Stage 3 (M3, for contrast): "Systematically deconstructs and analyzes complicated problems using process-based solutions for de-biasing... Able to articulate their analytical process for forming hypotheses."

**In the case**: does the candidate decompose the prose into facts → constraints → objectives → open questions, and notice anomalies (the incident that contradicts the stated policy)? A2 does it with help; M1 does it alone and can narrate the method; M2 does it every time and names what they are *not* sure of.

### Problem Diagnosis (Stage 2 at A2/M1; Stage 3 at M2)
Stage 2: "Actively develops (re)framing skills... asking probing questions, testing causality (root, contributing, immediate, underlying, distal, etc.), and uncovering their own and stakeholders' biases, beliefs, and assumptions... Identifies most anomalies... Learns the impact of different frames on the set of potential solutions."

Stage 3 (M2): "Effectively (re)frames problems/opportunities across a variety of complicated contexts. Challenges stakeholders' underlying assumptions and beliefs. Has a toolkit of strategies they select from and chooses the best fit for each situation, developing multiple hypotheses to test diverse perspectives."

**In the case**: the clarifying-question window. A2 asks about missing numbers. M1 asks questions that test causality ("was the 94-minute wait caused by the ordering rule or by nobody re-checking acuity?") and asks about the things the packet leaves conflicting. M2 reframes: "the target of zero diversions and the LWBS problem are the same problem seen from two sides; which one does the department actually pay for?"

### Elegant and Sustainable Solutions (Stage 2; A2 Beginner → M1 Competent)
"Develops design skills to better understand how to create elegant and sustainable solutions in clear and complicated contexts. Deliberately practices simplifying solutions and consciously considers long-term impacts from a sustainability/resiliency perspective, often still in isolation rather than holistically."

**In the case**: this is the "Architect" EP for practical purposes. A2 produces a working design that is more complicated than it needs to be, or handles one edge case with a special branch each time. M1 *deliberately simplifies* (one scoring function instead of six if-branches, one state machine instead of scattered flags) and can say what they left out and why. M2 also says what will break in a year and what the operator will need to tune.

### Models and Frameworks (Stage 2 Proficient at A2/M1; Stage 3 Beginner at M2)
Stage 2: "Grasps underlying principles guiding their design, construction, and use. Applies models and frameworks... in real-world, clear situations with supervision. Learns models' and frameworks' strengths and limitations (biases, assumptions, contexts)."
Stage 3 (M2): "Understands how to select appropriate tools for a given problem/context and adapts tools to fit specific circumstances. Customizes models and frameworks to better fit nuances of particular problems."

**In the case**: does the candidate recognize the problem class (priority queue with aging, interval scheduling, SCAN/LOOK, earliest-deadline-first, insertion heuristic, finite state machine) and name the limitation of that model in this context? M1 names the model and one limitation. M2 adapts it and says which knob they'd expose.

### Systems Thinking (A2 Stage 1 Proficient → M1 Stage 2 Beginner)
Stage 1: "Identifies business and technology system boundaries, including automated or manual processes (inputs, outputs), organization structures (decision rights), software systems... Analyzes clear systems and understands direct cause-and-effect relationships."
Stage 2 (M1): "Recognizes patterns (such as systems archetypes) in clear real-world systems' behaviors... Practices using the language of systems thinking, such as feedback/loops, stocks, flows, and delays/latency, when describing problems/opportunities."

**In the case**: this is the biggest single step from A2 to M1 and the panel knows it. A2 draws the boundary (what is an input, what is an event, who decides). M1 *uses the vocabulary*: "the wait queue is a stock, arrivals and placements are flows, cleaning time is a delay, and the acuity-only rule creates a starvation feedback loop for low-acuity patients." M1 spots the archetype (fixes that fail, shifting the burden, escalation) in the packet's incidents. Beginner means episodic evidence is enough: doing it once, clearly, on a real point in the design counts.

### Patterns and Principles (Stage 2)
"Applies patterns and principles in controlled or guided work assignments within clear contexts, often following established examples or templates."

**In the case**: separation of decision from execution, event-driven design, idempotent handlers, single source of truth, fail-safe defaults. M1 applies at least two of these on purpose and can name them.

### Points of View (Stage 2)
"Builds credibility by providing sound, sometimes novel, although not yet original, analyses and recommendations based on causal models of understanding for simple to complicated systems in short (<=1 year) time horizons."

**In the case**: the candidate takes a position ("I would not let the system reassign a bed already promised to an ambulance, and here is why") rather than listing options and asking the panel to choose.

### Effective Writing (A2 Stage 2 → M1 Stage 3 Beginner)
Stage 3: "Adapts message to stakeholders' communication styles and perspectives... Effectively builds persuasive presentations on clear and complicated topics without assistance."

**In the case**: the pseudocode plus walkthrough is a presentation. M1 leads with the decision model, then the pseudocode, then a worked walkthrough on the packet's own incident, then the open questions. A2 reads the pseudocode top to bottom.

## Answer ladder to use in every grill-questions.md

- **Weak (below A2)**: "It felt right" / "that's how it's usually done" / restates the decision instead of justifying it / cannot say what the alternative was.
- **A2**: gives a reason, but the reason is local ("acuity 1 is more urgent so it goes first"). Does not name the trade-off or the alternative. Handles the follow-up only if it was anticipated.
- **M1**: explicit reasoning, names the trade-off, names at least one alternative and why it was rejected, and can say what assumption the decision rests on and what breaks if the assumption is wrong. Uses systems language at least once where it fits (stock, flow, delay, feedback loop).
- **M2**: everything at M1 plus: reframes the question if the question's premise is off, identifies which knob an operator would tune and what the observable symptom of mis-tuning is, states the second-order effect on another part of the system, and is comfortable saying "I'd change my design if X; here is how I'd find out X."

## What the panel is actually doing

The panel questions are not a knowledge test. They are testing whether decisions were *conscious*. A design on the wrong track with fully articulated reasoning scores higher than a good design the candidate cannot defend. Every rubric row must reward articulated reasoning over correctness alone, without letting a candidate talk their way past a design that does not work on the packet's own incidents.
