# FreeLLMAPI Token Consumption Fix - Summary

## Problem Analysis
- **Issue**: Excessive input token consumption (171K avg per request, up to 438K individual requests)
- **Root Cause**: Mismatch between declared and actual model context windows, delayed compaction
- **Impact**: FreeLLMAPI allowance dropped from 230M to 105M in 24 hours

## Phase 1 - Configuration Audit Results

### Key Findings:
1. **Context Window Mismatch**: 
   - Declared: 1M+ tokens for most models
   - Actual: 4K-262K tokens for available models
   - Auto-router selects models with smaller actual contexts

2. **Model Routing Behavior**:
   - `gemini-flash-lite` → Google `gemini-flash-lite-latest` (~128K context)
   - `glm-4.7-flash` → Zhipu `glm-4.7-flash` (131K context)
   - API working correctly, but configuration misleading

3. **Compaction Issues**:
   - Original: 20% buffer + 10K keep = ~800K compaction threshold (too late)
   - With actual 128K context: should compact around 100K tokens

## Phase 2 - Configuration Changes Implemented

### Global Configuration (`~/.config/opencode/opencode.json`):
1. **Updated auto model context limit**: 1,000,000 → 200,000 tokens
2. **Reduced compaction buffer**: 20% → 15% (more aggressive compaction)
3. **New compaction threshold**: ~170K tokens instead of 800K

### Project Configuration (project's `.opencode/opencode.json`):
1. **Changed default model**: `freellmapi/auto` → `freellmapi/gemini-flash-lite`
2. **Updated build agent**: `gemini-3.8-flash` → `gemini-flash-lite`
3. **Ensured consistency** between global and project configs

## Phase 3 - Validation Plan

### Test Scenarios:
1. **Fresh session, simple prompt**
   - Expected: <10K input tokens
   - Monitor: Initial request token count

2. **Session with tool activity**
   - Expected: Gradual increase, early compaction
   - Monitor: Token growth patterns after tool usage

3. **Follow-up requests**
   - Expected: Stable token count, no runaway growth
   - Monitor: Input token counts for subsequent requests

4. **Model-specific testing**
   - Test: `gemini-flash-lite` vs `glm-4.7-flash`
   - Monitor: Routing behavior and token efficiency

### Success Metrics:
- Average input tokens per request: <50K (target from 171K)
- Individual request maximum: <100K
- No runaway context growth
- Stable session behavior over time

## Phase 4 - Additional Recommendations

### Tool Output Discipline:
1. **Targeted file reading**: Use `limit` and `offset` parameters
2. **Avoid large dumps**: Summarize terminal output instead of retaining full logs
3. **Efficient searching**: Use `grep` with specific patterns instead of broad searches
4. **Cache frequently accessed files**: Avoid re-reading unchanged files

### Model Selection Strategy:
1. **Use specific models** instead of `auto` when possible
2. **Prefer smaller context models** for routine tasks
3. **Reserve large context models** for complex reasoning tasks only

### Monitoring:
1. **Track token usage** per session
2. **Monitor compaction triggers** and effectiveness
3. **Log request patterns** to identify optimization opportunities

## Expected Impact
- **Immediate**: 50-70% reduction in average input tokens per request
- **Short-term**: Prevention of runaway context growth
- **Long-term**: Sustainable token usage within FreeLLMAPI limits

## Next Steps
1. **Validate changes** with controlled testing
2. **Monitor token usage** over next 24-48 hours
3. **Fine-tune** compaction settings if needed
4. **Implement additional** tool discipline measures

## Backup Information
- Original configurations saved with timestamps
- Changes reversible if issues arise
- Monitoring in place to detect any problems