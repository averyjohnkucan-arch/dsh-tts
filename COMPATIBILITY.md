# DSH compatibility

## 0.2.3

All 18 tests passed on Linux x64 with Node 24.22.3 and DeepSeek Harness 0.2.2-rc.5. A clean private Qwen3 CPU runtime produced a 1.6-second, 24 kHz WAV using Ryan and seed 42. The restore command verified all 12 pinned checkpoint files and selected the model in an isolated DSH home. The transfer regression covers resuming after an incomplete response and rejecting a mismatched byte range.

## 0.2.1

Reviewed on November 14, 2026 against DSH **0.2.2-rc.1**, Cordis **4.1.0** and Schemastery **3.19.0**. Dependency declarations and lockfiles target the current host instead of pulling in the older DSH/Cordis API generation.

Updated host constraints and made the optional Tool Manager discovery diagnostic portable across sibling repositories or an explicit manager root. Updated that diagnostic to native batch dispatch. Tested audio processing with an isolated Python runtime.

DSH 0.2.2 declares Node 24.9 or newer. Compatibility checks cover the existing Node 22.22 installation as well as an isolated Node 24 runtime; the user’s system runtime was not changed. CI uses Node 24. Model servers, CUDA kernels and optional large model downloads are outside this source/API compatibility check; request serialization and scheduler tests use controlled local fixtures where appropriate.

The GitHub update does not replace an already-installed plugin automatically. Update the plugin through DSH to use this release, preserving its saved settings and model profiles.
