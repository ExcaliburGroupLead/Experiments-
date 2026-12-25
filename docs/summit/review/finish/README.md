# Today · Finish line

The second review adds a Summit finish ribbon that stretches across the phone and breaks apart as two side bursts scatter 180 pieces of confetti. The mountain trail and flag climb into the settled daily completion card, which carries a small checkered stripe. [First version](../ascent/README.md)

Serve the repository root on localhost and visit `/docs/summit/review/finish/`. Tap the final reading task. Reset demo returns to 5/6 for an explicit replay. Demo records use their own session-storage key. Personal goals and history keep the same completion semantics as the first version. Undo and recheck quietly update the card.

Chromium 154 passed checks at 390px and 320px for ordinary and final task completion, correction, optional goals, dismissal, navigation, reload, keyboard activation and reduced motion. Reduced motion shows the finished card and stationary stripe. Independent physical-device and screen-reader tests remain open.

[Silent mobile recording](summit-finish-line.mp4) · [Finished card](summit-finish-line.png)

The recording contains 167 frames at 25 fps, 390 × 844 pixels, with a duration of 6.68 seconds. The animation settles after 3.8 seconds.

The owner approved the race finish and requested the headline **Reached today’s summit!** for both the animation and the settled card. The same wording opens the accessibility announcement.
