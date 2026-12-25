# Summit sound design review

**Owner decision · deferred.** The owner rejected all four synthesized samples, including their use in the reel and the two audible review videos (Sentinel_6d430391b6f08191afa5560924cd261e). These files remain as review provenance. No current audio is approved for shipping. Future sound design, timer audio and an optional setting belong in the non-launch-blocking backlog. Use the approved [silent daily celebration](../finish/summit-finish-line.mp4) and [silent challenge finale](../finale/Summit-Challenge-Finale.mp4) for visual review.

All four effects are original, deterministic procedural synthesis. No samples, songs, recognizable melody, or external recordings. They are distinct but share a restrained tactile / outdoor achievement character. The cue sequence in the 16-second review reel is as follows:

| Cue | Listen at | Duration | Peak | Product event |
|---|---:|---:|---:|---|
| Check-in | 0:00.45 | 0.24 s | -17 dBFS | A successful previously incomplete action is marked done. Quiet, woody click. Not for tab switches, edits, false writes, keyboard, or reopening saved days. |
| Day complete | 0:02.00 | 2.15 s | -10.8 dBFS | The final required task takes the day from incomplete to complete; a short gliding lift, tape snap and compact warm chime. |
| Challenge complete | 0:05.00 | 8.00 s | -8.3 dBFS | Newly won challenge only; continuous ascent at start, finish impact at 2.67 s, confetti shimmer and badge glint at ~4.32 s, then quiet settled recap. |
| Timer finished | 0:14.00 | 1.05 s | -12.5 dBFS | Workout/focus timer actually reaches zero. Soft two-tap alert, not every timer start/stop. |

The challenge mix uses original exact video bitstream, verified matching SHA256 of the stream before/after audio mux; 8.00s, 540×1040, 192 frames, 24fps. AAC stereo 48kHz, -8.3 dB true peak, -20.6 LUFS integrated, no clipping. It is a synthetic design review, not a physical-device recording.

## Integration proposal (no live implementation)
- Settings > Preferences > **Sound Effects** toggle, independent of OS volume, device silent mode, accessibility motion preference, and optional haptics. Default on only if output obeys silent switch and interrupted audio; do not request permission or override user system policy. Provide a preview button and device-volume-respecting audio; exact default and Android behavior need device verification. Use a platform ambient/non-interrupting audio session category and do not take audio focus to interrupt music, calls, or podcasts.
- Respect OS silent mode, Do Not Disturb policy and volume. When a phone is silent, visuals and optional existing haptics still convey success. Do not make audio essential; reduced-motion can have a static success record and a short optional sound, no full-duration autoplay.
- One-shot cues are keyed to validated completion transitions, not to rendering or navigation. No duplicate sound on sync/reconnect/undo corrections/reload/archive. If the final check-in also triggers a challenge award, the challenge sound wins and suppresses check-in/day cue. If day completion happens, suppress the small check-in cue. Do not queue celebrations inaudibly in the background or replay on reopen.
- Timer alert is independent of celebration effects but should be controlled by the same master preference or user-defined separate timer alert preference, to decide later. No background timer notifications or sound exceptions unless separately approved; test iOS/Android foreground/background, silent mode, media already playing, screen-reader/VoiceOver and volume extremes before claiming release.
- Keep all cues short, normalized independently (levels above are digital signal peaks, not SPL). File masters are stereo 48kHz PCM16. For production use encoded format chosen after device testing; no new dependencies/provider or paid audio. Never generate a sound on routine scrolling, view changes, date browsing, loading, planner typing or ordinary navigation.

## Daily video alignment
Use the exact approved race ribbon recording when available. For the 2.15-second day master, start 0.56 seconds prior to the ribbon rupture (or use the rewind-independent visual event scheduler to trigger lift and snap separately); the snap at +0.56 sec and compact bell at +0.59–0.65 sec are intentionally linked. Avoid overlays and keep the existing silent master unchanged.

The master tracks and original generator are in the source pack. Measured decoded audio stream and video hash checked. No physical listening or speaker test was available in this executor; subjective device review outstanding.


[Watch the daily finish with sound](Summit-Daily-Finish-Audible.mp4) · [Silent original](../finish/summit-finish-line.mp4)

In the approved “Reached today’s summit!” recording, zero-based frame 48 (1.92 s) still shows a joined ribbon. Frame 49 (1.96 s) is the first with daylight between the halves. The 2.15 s day-complete master starts at 1.40 s, placing the snap at 1.96 s and the bell at 1.99–2.05 s. Correlation against the decoded stereo AAC track located the cue at sample 67,200 at 48 kHz. Decoded true peak was −10.8 dBTP with zero clipped samples.

Both copies contain the same 167 H.264 frames at 390 × 844 and 25 fps over 6.68 s. Their stream-copied Annex B video SHA-256 is `c1db29cb99dcafd727b2d9d628a75c9cac8278456ca84147382ca3a8857bd3dd`. This review file demonstrates cue timing. Phone speaker playback and system silent-mode behavior still need device testing.
