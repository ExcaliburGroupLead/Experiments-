# Challenge library and builder · review 5

**Simple by default, customizable by choice.** The first screen recommends one challenge and explains its fit. A person can review the standard rules, browse the library or build their own. This is a synthetic interaction study. The draft lives in page memory and confirmation ends the demo.

## Decisions and review questions

The owner approved recommendations first, browsing by category or across the full library, twelve polished templates, a “Create your own” route and details showing duration, requirements and success. They also requested a blank idea field and a microphone for describing a fully custom challenge. The owner clarified that voice input appears incrementally in the same editable description field (Sentinel_044e5696b7508191a6612b845f347c66). The structured challenge still requires explicit confirmation. The broader design principle is explicit in Sentinel_1a1b2657577c8191aaf9728e4c3fc16b. Library approval is recorded in Sentinel_8fd8a16db81c8191aba0d2082b9f6669, replying to Sentinel_4778106663208191b46c20f8ca471314.

[Onboarding decisions](../../onboarding-review-01.md) carry through. A standard preserves the template rules. Customizing produces a separate version. An optional personal goal does not affect success. Review and confirmation precede any actual start. Mandatory accounts and cross-device sync remain launch requirements for the real product. This isolated prototype has neither.

The exact twelve candidate names and illustrative rules come from the two-part format proposal beginning at Sentinel_23620a5352d88191ab05d5ff8504c6a3. The two original 75-day programs appear separately. Draft Walk 28, Read 30 and Focus 14 are previews of proposals; existing built-ins still use their own definitions. The example quotas, group labels, best-fit explanation, order within categories, input interpretation and copy are open for review. The candidate format has its own in-memory object. Editing a standard copies that object. [Existing scoring and compatibility evidence](../../2026-12-24-format-qa.md)

## Try the flow

- From the library, tap **Goals → Add a challenge** to try the proposed entry point. The center Today tab and adjacent navigation are context for this isolated review. Only Goals opens another sample screen.
- Open **Walk 28 → Start standard** to inspect the unedited plan. Confirm or cancel. Open **Customize ruleset** to edit duration, required tasks, targets, cadence, rest, misses and success. Personal goals are optional.
- Choose **Create your own**. The description starts blank. Type an idea, use the example, or tap the mic to see a fictional example appear word by word in the same field. The demo appends to existing text. Type or tap stop to interrupt it and edit in place.
- **Build a draft** uses local example matching. It understands a few duration, target and cadence phrases. It preserves the original words and leaves unrecognized fields for review. The evening sketchbook example also demonstrates proposed rest and success rules. Manual entry uses the same editable form and preview. Confirmation is explicit on both routes.
- An actual voice feature needs separate, just-in-time microphone consent, a usable denial/manual fallback, reviewable transcript and secure processing. Decide on local versus remote speech processing, providers, access, deletion and retention for audio, transcripts and prompts before implementing. The demo requests no microphone access, holds no recording and sends no prompt.

## Review files

[Library](screens/Summit-Library.png) · [Template details](screens/Summit-Template.png) · [Describe a challenge](screens/Summit-Describe.png) · [Inline dictation](screens/Summit-Inline-Voice.png) · [Structured draft](screens/Summit-Draft.png) · [Confirmation preview](screens/Summit-Preview.png)

Open the [interactive source](index.html) from a local server at the repository root, or bundle the HTML, existing fonts, licenses and peak artwork into a single offline file:

```sh
python3 docs/summit/review/library/standalone.py /tmp/Summit-Challenge-Library.html
node docs/summit/review/library/verify.cjs /tmp/Summit-Challenge-Library.html
```

The test serves the exact bundled HTML on an ephemeral loopback port. Supply `PW_MODULE` and `CHROMIUM` for an existing Playwright installation and Chromium binary. Set `CAPTURE_DIR` to capture the six screens at 390 × 844.

Chromium 154.0.8037.57 passed the bundled review at 320 × 844 and 390 × 844. At both sizes the walkthrough entered from Goals, filtered every category, opened all fourteen details, canceled standard previews, checked the six 75 Hard tasks, changed a copy to 20 days, canceled it, and confirmed the standard still showed 75 days. Typed input, incremental inline dictation, keyboard activation and stop control, mid-stream editing, cancellation on exit, manual required-field validation, adding/removing tasks, optional goal separation, preview/edit/confirm, keyboard activation and reload passed. No external requests, microphone requests or page errors were observed. The six screenshots were captured from the tested 390px build. Physical devices, screen readers, speech recognition, AI, account and sync services remain outside this review.
