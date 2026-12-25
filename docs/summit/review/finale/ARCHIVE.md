# Finale archive and reproduction

This is the original synthetic challenge-win presentation delivered for review, not production. No challenge rules or win/finish criteria were altered. A finished-without-win attempt does not receive a medal; challenge outcome determines presentation.

The exact review source ZIP was unpacked into this directory; the redundant ZIP is omitted. The original HTML is a generated self-contained artifact embedding the original MP4, recap PNG and existing Summit assets. It is omitted as redundant, but reproduced byte-for-byte from the archived template and existing shared assets using the original source builder.

## Review files

- [Original animation MP4](Summit-Challenge-Finale.mp4)
- [Original finisher recap PNG](Summit-Finisher-Record.png)
- [Original source/readme](README.md)

## Reproduce the delivered HTML

From this directory in an isolated checkout, copy the existing shared font and mountain into the build root and run:

```sh
cp ../../../../challenge-app/summit-mobile/assets/Summit.ttf .
cp ../../../../challenge-app/summit-mobile/assets/peak.jpg .
python3 build.py
node verify.cjs
```

The generated `Summit-Challenge-Finale.html` must match SHA-256 `e4942285e14b9f5d22ee2d1b454e2befee8679fe7672ee3aa38d8e2705d08d86` (2,643,137 bytes). The original programmatic MP4 is 8.000 seconds, 540×1040, 192 frames, 24fps H.264 and contains no audio stream. The producer visually checked climb, tape, confetti and settled recap state and tested the HTML state flow with synthetic DOM mocks. This is not a recording of the installed app; physical device, browser interaction and reduced-motion acceptance remain unverified.

## Exact archived SHA-256

| File | SHA-256 |
|---|---|
| `README.md` | `f733e4e56f7972d3d62a78f04a6b3446d19b185b105a59cf06250994af87cb3c` |
| `Summit-Challenge-Finale.mp4` | `dae897fd79e8ccf0ce2298d1304e852cdf8359efee59fe82cad15f2d1157a704` |
| `Summit-Finisher-Record.png` | `5815f5cf0e6c53b70b0136ba88dea8fe20a87ece25b00a4a9823d996ab4a4363` |
| `build.py` | `04b7eeaebd09c8378fd0306de6203b8cc445571b4ed32955e426c1259c9ad762` |
| `render.py` | `3579c62995c9d06e04ea3769c6cd47dffb44b31cc8dcc846fcf24a3598af1b97` |
| `template.html` | `072469c59a49ebe43d7c19ce64fdc38fe548c6e00621edc50cecf05713a33b49` |
| `verify.cjs` | `b4acdac33ab05eae2effc290abc12bed08c285f53aa7716c98b0e693b97b5486` |
