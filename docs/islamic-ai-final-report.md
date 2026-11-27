# Deen AI workspace review

The original desktop workspace measured 1,120 × 826 pixels at a 1,280 × 720 viewport. Its top edge was already 156 pixels below the viewport top. The welcome screen stacked suggestions below the composer and required scrolling. The earlier stylesheet also capped thread height independently of the space taken by the header and composer.

The new desktop rail opens by default above 1,000 pixels. At narrower widths the conversation gets the available space. Phones use a native modal history drawer with Escape dismissal and focus restoration. The desktop conversation uses a flexible reading pane above the composer. Very short windows allow page scrolling so controls remain reachable. Long tables and fenced code have their own horizontal scroll area. Native textarea content sizing allows multiline entry up to a bounded height.

The global theme preference drives ivory paper and midnight navy surfaces. Gold marks topic icons and focus. The welcome cards place editable questions in the composer. Selecting Send submits the question. The theme control stays in the existing global toolbar. The guest sidebar links to sign-in. Signed-in accounts see their saved conversations, search, pagination and management actions. The active chat keeps its ID through a same-tab refresh.

## Interaction checks

| Control | Operation | Verification |
| --- | --- | --- |
| Welcome cards and composer | Choose a prompt, edit it, submit with Enter or Send | Rendered Chrome and local guest API |
| Answer style and language | Four modes and English, Urdu, Roman Urdu selectors | Browser selection checks and request-body tests |
| History and New Chat | Open drawer, dismiss with Escape, clear active selection, restore a selected account chat | Browser and component tests |
| Theme | Switch shared theme with an active thread | Browser retained 100 messages |
| Copy and retry | Read copied reply from clipboard and recover after a simulated failed request | Browser |
| Citations | Expand a source card and render source-owned metadata | Browser fixture and component tests |
| Jump to latest | Scroll to earlier content, then return to the last message | Browser |
| Stop | Abort an in-flight request and discard partial output | Component and transport tests |
| Report and history management | Submit an owner-scoped report, rename or delete a saved conversation | Component and API suites |
| Learning links | Open Academy or a linked lesson | Existing hash navigation |

## Evidence

Browser scripts cover 30 composer geometry combinations and 21 selector/viewport combinations. The stress run sent 50 fixture turns, displayed 100 messages and 50 tables with long English and Urdu text, and checked page width on mobile. Source fixtures and generated test paragraphs are layout data. The separate live contextual FreeModel request used 988 tokens and completed in 5.9 seconds with the configured Qwen Flash model. The test used an isolated database. The application continues to use the existing authentication, citation checks, streaming, Groq fallback and account storage.

The baseline screenshot is in `.openai/ai-before.png`. The `.openai/deen-studio/` directory contains desktop light and dark welcome states, an active conversation, mobile welcome, the drawer, an error state and the long mixed-script conversation. Reproduce with `node scripts/verify-deen-studio.mjs` followed by `node scripts/verify-deen-studio-stress.mjs` against the local application.

Changes are in CloudAssistant.tsx, deen-studio.css, AssistantText.tsx, translations.json and the browser checks. Reviewed screenshots include the desktop dark workspace and mobile welcome. Browser emulation covers layout and pointer interaction. Physical soft keyboards and screen-reader speech require device testing.

The signed-in Chromium run passed against Firebase Auth emulator, Firebase Admin and temporary MongoDB with controlled model replies. It covered automatic saving, search, opening a conversation, renaming, deleting after confirmation, Urdu and Roman Urdu replies, and opening a supported Academy lesson. This run also passed 21 signed-in viewport and language combinations. A transient duplicate between streamed text and the final message was corrected before the successful run.

The frontend suite passed all 133 tests and the backend suite passed all 105. An additional run of 11 assistant and Markdown component tests passed after the final changes. Lint, type checking, the production static build and whitespace checks passed. No provider configuration changes were needed for the redesign. The workspace remains local.
