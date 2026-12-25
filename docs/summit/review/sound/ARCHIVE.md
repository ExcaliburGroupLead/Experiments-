# Summit sound review archive

**Rejected sound samples.** The retained audio is historical review material. See the [owner decision and backlog status](SOUND-DESIGN.md).

Exact original files from the producer’s source ZIP and delivered review artifacts; the redundant ZIP is not committed. All four original procedural sound effects, the four-cue reel and the audible challenge finale are synthetic design review material. This does not implement audio in the app, approve a default preference, modify challenge rules, or change the original silent recordings.

## Files and timing

- [Sound design and event/timing mapping](SOUND-DESIGN.md)
- [Original synthesizer](synthesize.py)
- [Check-in master](01-Check-In.wav)
- [Daily completion master](02-Day-Complete.wav) — 2.15 seconds; cue begins 0.56 seconds before the approved race ribbon rupture. Snap at +0.56s and compact bell at +0.59–0.65s.
- [Challenge completion master](03-Challenge-Finish.wav)
- [Timer master](04-Timer-Done.wav)
- [Four-cue reel](Summit-Sound-Review.wav)
- [Audible challenge video](Summit-Challenge-Finale-Audible.mp4)
- [Preserved silent original](../finale/Summit-Challenge-Finale.mp4)

## Verified PCM master properties

All five WAVs decode as 48 kHz stereo PCM16 without full-scale clipping.

| WAV | Duration | Peak dBFS |
|---|---:|---:|
| 01-Check-In.wav | 0.24s | -17.0 |
| 02-Day-Complete.wav | 2.15s | -10.8 |
| 03-Challenge-Finish.wav | 8.00s | -8.3 |
| 04-Timer-Done.wav | 1.05s | -12.5 |
| Summit-Sound-Review.wav | 16.00s | -8.3 |

The audible challenge MP4 retains the exact original H.264 video bitstream and adds a 48 kHz stereo AAC stream. Producer’s physical listening/device review remains unverified; this archive is not a release.

## Exact archived SHA-256

| File | SHA-256 |
|---|---|
| `01-Check-In.wav` | `b66f7baa16b1ffd98aeebf8173220f70e11df4da5391b12897578b2bc628a0ee` |
| `02-Day-Complete.wav` | `993a57c21854ddee45f176948638092bd8327b695de50f00ccbafdd201dc55f4` |
| `03-Challenge-Finish.wav` | `13d16da1dcf4ade9ec4c33be3371cf1897aa93189e495fbf8c6cd70cbc46bb4b` |
| `04-Timer-Done.wav` | `cb016796491c9568d4896c60b5e5f09dca2492485a7019db1650a481126d09d2` |
| `SOUND-DESIGN.md` | `62207cba4dcf5cb5678ff83bdcffdca4947cde0de04cc4b0e64b076f066dcca2` |
| `Summit-Challenge-Finale-Audible.mp4` | `c52fd7d0c61a65cf73454c621193fc41a729f8f5bf1aa6fdd968942d9632302c` |
| `Summit-Sound-Review.wav` | `a8c832b96302b40e419096e44b7a518c421b3ee41ed4d1edf87008dedae91ec1` |
| `synthesize.py` | `7c8f1addb211eccc26c709d5862d917b2a5683ee9f20373c896767190be54ba7` |
