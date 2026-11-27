# Academy redesign audit — 27 November 2026

Implemented locally:
- Editorial illustrated hero, compact preferences, My Learning link, consistent ivory/navy surfaces.
- Seven existing tracks and illustration mappings retained; track titles open course overview/curriculum.
- Catalog alias normalization for Badar/Badr, Seerat/Seerah, Hijrat/Hijrah and Urdu equivalents; clear search.
- Device learning preferences persist through existing preferences store.
- Course, lesson, quiz option, source and notes surfaces restyled; labeled progress controls.
- Mobile preferences expand in flow after an Urdu overflow was reproduced and fixed.

Evidence:
- Production build passed.
- Frontend suite initially 132/133: obsolete heading assertion updated; all 8 Academy tests subsequently passed.
- Backend suite initially 104/105: quota test returned 503 instead of 429; targeted rerun passed. No backend change made; intermittent failure remains to investigate.
- Browser: seven tracks, Badar search, clear search, course overview, both themes, widths 320/360/390/430/768/1024/1280/1440/1920.
- Guest notes and step saved and restored on reload; Urdu RTL and opened mobile preferences checked, no overflow after correction.
- Screenshots in .openai/academy-redesign.

Remaining brief requirements:
- Complete authenticated end-to-end Academy pass, provider verification and full interaction inventory.
- Academy streaming/cancellation/retry, expanded quiz results and bookmark removal still use existing capabilities; not newly implemented.
- Complete image-by-image religious depiction review and performance comparison were not conducted.
- Physical mobile keyboard and screen reader testing not conducted.
- Historical source review remains outstanding. UI redesign does not approve content.
- This is a partial implementation of the full brief; no push or deployment.
