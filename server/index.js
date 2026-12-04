// import express from 'express';
// import fs from 'fs';
// import path from 'path';
// import { fileURLToPath } from 'url';
// import dotenv from 'dotenv';
// import { GoogleGenAI } from '@google/genai';

// dotenv.config();

// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);
// const ROOT = path.resolve(__dirname, '..');

// const app = express();
// const PORT = process.env.PORT || 3000;
// const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
// const API_KEY = process.env.GEMINI_API_KEY || '';

// app.use(express.json({ limit: '64kb' }));
// app.use(express.static(path.join(ROOT, 'public')));

// // Load parsed Composio catalog once at startup
// const catalogPath = path.join(ROOT, 'data', 'composio_catalog.json');
// let managedSet = new Set();
// let byoSet = new Set();

// const normalizeKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// try {
//     const raw = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
//     managedSet = new Set((raw.managed || []).map((x) => normalizeKey(x.name)));
//     byoSet = new Set((raw.byo || []).map((x) => normalizeKey(x.name)));
// } catch (err) {
//     console.warn('Could not load data/composio_catalog.json:', err.message);
// }

// function lookupManagedStatus(appQuery) {
//     const key = normalizeKey(appQuery);
//     if (!key) return null;
//     if (managedSet.has(key)) return true;
//     if (byoSet.has(key)) return false;

//     // Fallback substring check for queries like "Google Drive" or "hubspot.com"
//     for (const m of managedSet) {
//         if (key.includes(m) || m.includes(key)) return true;
//     }
//     for (const b of byoSet) {
//         if (key.includes(b) || b.includes(key)) return false;
//     }
//     return null;
// }

// function extractGroundedSources(response) {
//     const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
//     const seen = new Set();
//     const links = [];

//     for (const ch of chunks) {
//         const uri = ch?.web?.uri;
//         if (!uri || !/^https?:\/\//i.test(uri) || seen.has(uri)) continue;
//         seen.add(uri);
//         links.push([ch?.web?.title || new URL(uri).hostname, uri]);
//         if (links.length >= 4) break;
//     }
//     return links;
// }

// function parseJsonSafely(text) {
//     const cleaned = String(text || '')
//         .trim()
//         .replace(/^```(?:json)?\s*/i, '')
//         .replace(/\s*```$/i, '')
//         .trim();

//     try {
//         return JSON.parse(cleaned);
//     } catch {
//         const start = cleaned.indexOf('{');
//         const end = cleaned.lastIndexOf('}');
//         if (start !== -1 && end !== -1 && end > start) {
//             return JSON.parse(cleaned.slice(start, end + 1));
//         }
//         throw new Error('Model returned invalid JSON.');
//     }
// }

// const guideResponseSchema = {
//     type: 'OBJECT',
//     properties: {
//         name: { type: 'STRING' },
//         diff: { type: 'INTEGER' },
//         label: { type: 'STRING' },
//         start: { type: 'STRING' },
//         approval: { type: 'STRING' },
//         effort: { type: 'STRING' },
//         summary: { type: 'STRING' },
//         reqs: {
//             type: 'ARRAY',
//             items: {
//                 type: 'ARRAY',
//                 items: { type: 'STRING' }
//             }
//         },
//         steps: {
//             type: 'ARRAY',
//             items: {
//                 type: 'ARRAY',
//                 items: { type: 'STRING' }
//             }
//         },
//         blockers: {
//             type: 'ARRAY',
//             items: {
//                 type: 'ARRAY',
//                 items: { type: 'STRING' }
//             }
//         },
//         src: {
//             type: 'ARRAY',
//             items: {
//                 type: 'ARRAY',
//                 items: { type: 'STRING' }
//             }
//         },
//         unc: {
//             type: 'ARRAY',
//             items: { type: 'STRING' }
//         }
//     },
//     required: [
//         'name',
//         'diff',
//         'label',
//         'start',
//         'approval',
//         'effort',
//         'summary',
//         'reqs',
//         'steps',
//         'blockers',
//         'src',
//         'unc'
//     ]
// };

// const SYSTEM_INSTRUCTION = `You are an integration research assistant helping developers set up provider OAuth apps before connecting users to an app in an AI agent.
// Be honest and transparent about evidence. Never invent URLs, prices, review wait times, or endpoints if unsure.
// Use Google Search grounding when available to check official developer documentation, OAuth app setup rules, scopes, and review requirements.
// Return JSON matching the schema:
// - diff: integer 1 (very easy) to 5 (very hard / partner-gated / heavy review)
// - label: short difficulty label like "Easy", "Medium", "Hard", or "Hard (partner-gated)"
// - start: time to first working OAuth app / sandbox setup
// - approval: approval or review wait (or "None" when self-serve)
// - effort: developer effort estimate
// - summary: 2-3 clear sentences on difficulty, approval nuances, and main gotchas
// - reqs: 4-7 items, each a 2-element string array [requirement_text, confidence] where confidence is "docs", "reported", or "unsure"
// - steps: 5-8 items, each a 2-element string array [actor, step_text] where actor is "A" (an AI agent/coding assistant can do this), "H" (a human must do this: console clicks, org/admin approval, legal/privacy pages, submitting for review), or "B" (both)
// - blockers: 3-5 items, each a 3-element string array [blocker_title, resolution_or_workaround, confidence] where confidence is "docs", "reported", or "unsure"
// - src: 0-3 items [label, https_url] ONLY for official provider documentation URLs supported by search or high confidence; otherwise []
// - unc: 2-4 strings listing what could not be verified without live doc inspection or real account testing`;

// app.get('/api/health', (_req, res) => {
//     res.json({
//         ok: true,
//         aiEnabled: Boolean(API_KEY),
//         model: MODEL,
//         catalogCounts: {
//             managed: managedSet.size,
//             byo: byoSet.size,
//             total: managedSet.size + byoSet.size
//         }
//     });
// });

// app.post('/api/generate-guide', async (req, res) => {
//     const query = String(req.body?.query || '').trim();
//     if (!query) {
//         return res.status(400).json({ error: 'Please provide an app name or website.' });
//     }
//     if (!API_KEY) {
//         return res.status(503).json({
//             error: 'GEMINI_API_KEY is not configured on the server. Add it to .env to enable live generation.'
//         });
//     }

//     try {
//         const ai = new GoogleGenAI({ apiKey: API_KEY });
//         const prompt = `Research OAuth app setup, developer console steps, scopes, and approval requirements for: ${query}`;

//         let response;
//         let webSearchUsed = false;

//         try {
//             response = await ai.models.generateContent({
//                 model: MODEL,
//                 contents: prompt,
//                 config: {
//                     systemInstruction: SYSTEM_INSTRUCTION,
//                     tools: [{ googleSearch: {} }],
//                     responseMimeType: 'application/json',
//                     responseJsonSchema: guideResponseSchema
//                 }
//             });
//             webSearchUsed = true;
//         } catch (groundingErr) {
//             console.warn('Grounded structured JSON fallback to ungrounded structured JSON:', groundingErr?.message || groundingErr);
//             response = await ai.models.generateContent({
//                 model: MODEL,
//                 contents: prompt,
//                 config: {
//                     systemInstruction: SYSTEM_INSTRUCTION,
//                     responseMimeType: 'application/json',
//                     responseJsonSchema: guideResponseSchema
//                 }
//             });
//             webSearchUsed = false;
//         }

//         const parsed = parseJsonSafely(response.text);

//         // Merge grounded web sources if model returned none
//         if (!Array.isArray(parsed.src) || parsed.src.length === 0) {
//             const groundedLinks = extractGroundedSources(response);
//             if (groundedLinks.length > 0) {
//                 parsed.src = groundedLinks.slice(0, 3);
//             }
//         }

//         const managedStatus = lookupManagedStatus(query) ?? lookupManagedStatus(parsed.name);
//         if (managedStatus !== null) {
//             parsed.m = managedStatus ? 1 : 0;
//         }

//         return res.json({
//             guide: parsed,
//             meta: {
//                 model: MODEL,
//                 liveGenerated: true,
//                 webSearchUsed
//             }
//         });
//     } catch (err) {
//         console.error('Guide generation error:', err);
//         return res.status(500).json({
//             error: err?.message || 'Failed to generate OAuth guide.'
//         });
//     }
// });

// app.listen(PORT, () => {
//     console.log(`OAuth Path Finder running at http://localhost:${PORT} (AI enabled: ${Boolean(API_KEY)})`);
// });

import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const app = express();
const PORT = process.env.PORT || 3000;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const API_KEY = process.env.GEMINI_API_KEY || '';

// Configurable cost rates (USD) — update if using a different model or billing tier
const INPUT_RATE_PER_1M = Number(process.env.GEMINI_INPUT_PER_1M || 0.30);
const OUTPUT_RATE_PER_1M = Number(process.env.GEMINI_OUTPUT_PER_1M || 2.50);
const SEARCH_RATE_PER_1K = Number(process.env.GEMINI_SEARCH_PER_1K || 14.0);
const FREE_MONTHLY_SEARCHES = Number(process.env.GEMINI_FREE_MONTHLY_SEARCHES || 5000);

app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(ROOT, 'public')));

// Load parsed Composio catalog once at startup
const catalogPath = path.join(ROOT, 'data', 'composio_catalog.json');
let managedSet = new Set();
let byoSet = new Set();

const normalizeKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

try {
    const raw = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    managedSet = new Set((raw.managed || []).map((x) => normalizeKey(x.name)));
    byoSet = new Set((raw.byo || []).map((x) => normalizeKey(x.name)));
} catch (err) {
    console.warn('Could not load data/composio_catalog.json:', err.message);
}

// Persistent cache for newly researched apps outside the core library
const cacheDir = path.join(ROOT, 'data');
const cachePath = path.join(cacheDir, 'generated_guides.json');
let generatedCache = {};

function loadCache() {
    try {
        if (!fs.existsSync(cachePath)) return {};
        const data = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
        return data && typeof data === 'object' ? data : {};
    } catch (err) {
        console.warn('Could not load data/generated_guides.json:', err.message);
        return {};
    }
}

function saveCache() {
    try {
        fs.mkdirSync(cacheDir, { recursive: true });
        fs.writeFileSync(cachePath, JSON.stringify(generatedCache, null, 2), 'utf8');
    } catch (err) {
        console.warn('Could not persist data/generated_guides.json:', err.message);
    }
}

generatedCache = loadCache();

let usageTotals = {
    uncachedCalls: 0,
    cacheHits: 0,
    inputTokens: 0,
    outputTokens: 0,
    searchQueries: 0,
    estimatedUsd: 0
};

function lookupManagedStatus(appQuery) {
    const key = normalizeKey(appQuery);
    if (!key) return null;
    if (managedSet.has(key)) return true;
    if (byoSet.has(key)) return false;

    for (const m of managedSet) {
        if (key.includes(m) || m.includes(key)) return true;
    }
    for (const b of byoSet) {
        if (key.includes(b) || b.includes(key)) return false;
    }
    return null;
}

function extractGroundedSources(response) {
    const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const seen = new Set();
    const links = [];

    for (const ch of chunks) {
        const uri = ch?.web?.uri;
        if (!uri || !/^https?:\/\//i.test(uri) || seen.has(uri)) continue;
        seen.add(uri);
        links.push([ch?.web?.title || new URL(uri).hostname, uri]);
        if (links.length >= 4) break;
    }
    return links;
}

function parseJsonSafely(text) {
    const cleaned = String(text || '')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

    try {
        return JSON.parse(cleaned);
    } catch {
        const start = cleaned.indexOf('{');
        const end = cleaned.lastIndexOf('}');
        if (start !== -1 && end !== -1 && end > start) {
            return JSON.parse(cleaned.slice(start, end + 1));
        }
        throw new Error('Model returned invalid JSON.');
    }
}

function computeCostEstimate(response, webSearchUsed) {
    const um = response?.usageMetadata || {};
    const inputTokens = Number(um.promptTokenCount || 0);
    const outputTokens =
        Number(um.candidatesTokenCount || 0) + Number(um.thoughtsTokenCount || 0);

    const gm = response?.candidates?.[0]?.groundingMetadata || {};
    const queriesList = Array.isArray(gm.webSearchQueries) ? gm.webSearchQueries : [];
    const searchQueries = webSearchUsed ? Math.max(1, queriesList.length) : 0;

    const tokenCostUsd =
        (inputTokens / 1_000_000) * INPUT_RATE_PER_1M +
        (outputTokens / 1_000_000) * OUTPUT_RATE_PER_1M;

    // Estimate incremental search cost relative to free monthly quota
    const priorSearches = usageTotals.searchQueries;
    const newTotalSearches = priorSearches + searchQueries;
    const billableAfter = Math.max(0, newTotalSearches - FREE_MONTHLY_SEARCHES);
    const billableBefore = Math.max(0, priorSearches - FREE_MONTHLY_SEARCHES);
    const billableQueriesInCall = Math.max(0, billableAfter - billableBefore);
    const searchCostUsd = (billableQueriesInCall / 1_000) * SEARCH_RATE_PER_1K;

    const totalCostUsd = tokenCostUsd + searchCostUsd;

    return {
        inputTokens,
        outputTokens,
        searchQueries,
        tokenCostUsd: Number(tokenCostUsd.toFixed(6)),
        searchCostUsd: Number(searchCostUsd.toFixed(6)),
        totalCostUsd: Number(totalCostUsd.toFixed(6)),
        ratesNote: `Assumes $${INPUT_RATE_PER_1M}/1M in, $${OUTPUT_RATE_PER_1M}/1M out, ${FREE_MONTHLY_SEARCHES} free search/mo then $${SEARCH_RATE_PER_1K}/1k`
    };
}

const guideResponseSchema = {
    type: 'OBJECT',
    properties: {
        name: { type: 'STRING' },
        diff: { type: 'INTEGER' },
        label: { type: 'STRING' },
        start: { type: 'STRING' },
        approval: { type: 'STRING' },
        effort: { type: 'STRING' },
        summary: { type: 'STRING' },
        reqs: {
            type: 'ARRAY',
            items: {
                type: 'ARRAY',
                items: { type: 'STRING' }
            }
        },
        steps: {
            type: 'ARRAY',
            items: {
                type: 'ARRAY',
                items: { type: 'STRING' }
            }
        },
        blockers: {
            type: 'ARRAY',
            items: {
                type: 'ARRAY',
                items: { type: 'STRING' }
            }
        },
        src: {
            type: 'ARRAY',
            items: {
                type: 'ARRAY',
                items: { type: 'STRING' }
            }
        },
        unc: {
            type: 'ARRAY',
            items: { type: 'STRING' }
        }
    },
    required: [
        'name',
        'diff',
        'label',
        'start',
        'approval',
        'effort',
        'summary',
        'reqs',
        'steps',
        'blockers',
        'src',
        'unc'
    ]
};

const SYSTEM_INSTRUCTION = `You are an integration research assistant helping developers set up provider OAuth apps before connecting users to an app in an AI agent.
Be honest and transparent about evidence. Never invent URLs, prices, review wait times, or endpoints if unsure.
Use Google Search grounding when available to check official developer documentation, OAuth app setup rules, scopes, and review requirements.
Return JSON matching the schema:
- diff: integer 1 (very easy) to 5 (very hard / partner-gated / heavy review)
- label: short difficulty label like "Easy", "Medium", "Hard", or "Hard (partner-gated)"
- start: time to first working OAuth app / sandbox setup
- approval: approval or review wait (or "None" when self-serve)
- effort: developer effort estimate
- summary: 2-3 clear sentences on difficulty, approval nuances, and main gotchas
- reqs: 4-7 items, each a 2-element string array [requirement_text, confidence] where confidence is "docs", "reported", or "unsure"
- steps: 5-8 items, each a 2-element string array [actor, step_text] where actor is "A" (an AI agent/coding assistant can do this), "H" (a human must do this: console clicks, org/admin approval, legal/privacy pages, submitting for review), or "B" (both)
- blockers: 3-5 items, each a 3-element string array [blocker_title, resolution_or_workaround, confidence] where confidence is "docs", "reported", or "unsure"
- src: 0-3 items [label, https_url] ONLY for official provider documentation URLs supported by search or high confidence; otherwise []
- unc: 2-4 strings listing what could not be verified without live doc inspection or real account testing`;

app.get('/api/health', (_req, res) => {
    res.json({
        ok: true,
        aiEnabled: Boolean(API_KEY),
        model: MODEL,
        cachedCount: Object.keys(generatedCache).length,
        usageTotals,
        catalogCounts: {
            managed: managedSet.size,
            byo: byoSet.size,
            total: managedSet.size + byoSet.size
        }
    });
});

app.get('/api/cached-guides', (_req, res) => {
    const list = Object.entries(generatedCache).map(([cacheKey, entry]) => ({
        cacheKey,
        cachedAt: entry.cachedAt,
        guide: entry.guide,
        meta: entry.meta
    }));
    res.json({ count: list.length, guides: list });
});

app.post('/api/generate-guide', async (req, res) => {
    const query = String(req.body?.query || '').trim();
    const forceRefresh = Boolean(req.body?.forceRefresh);

    if (!query) {
        return res.status(400).json({ error: 'Please provide an app name or website.' });
    }

    const cacheKey = normalizeKey(query);

    // Serve from persistent cache unless forceRefresh is explicitly requested
    if (!forceRefresh && cacheKey && generatedCache[cacheKey]) {
        const entry = generatedCache[cacheKey];
        usageTotals.cacheHits += 1;

        const managedStatus = lookupManagedStatus(query) ?? lookupManagedStatus(entry.guide?.name);
        const guide = { ...entry.guide };
        if (managedStatus !== null) {
            guide.m = managedStatus ? 1 : 0;
        }

        return res.json({
            guide,
            meta: {
                ...(entry.meta || {}),
                model: MODEL,
                liveGenerated: true,
                cached: true,
                cachedAt: entry.cachedAt,
                costEstimate: {
                    inputTokens: 0,
                    outputTokens: 0,
                    searchQueries: 0,
                    tokenCostUsd: 0,
                    searchCostUsd: 0,
                    totalCostUsd: 0,
                    ratesNote: 'Served from local generated cache ($0 incremental API/search cost)'
                },
                usageTotals
            }
        });
    }

    if (!API_KEY) {
        return res.status(503).json({
            error: 'GEMINI_API_KEY is not configured on the server. Add it to .env to enable live generation.'
        });
    }

    try {
        const ai = new GoogleGenAI({ apiKey: API_KEY });
        const prompt = `Research OAuth app setup, developer console steps, scopes, and approval requirements for: ${query}`;

        let response;
        let webSearchUsed = false;

        try {
            response = await ai.models.generateContent({
                model: MODEL,
                contents: prompt,
                config: {
                    systemInstruction: SYSTEM_INSTRUCTION,
                    tools: [{ googleSearch: {} }],
                    responseMimeType: 'application/json',
                    responseJsonSchema: guideResponseSchema
                }
            });
            webSearchUsed = true;
        } catch (groundingErr) {
            console.warn('Grounded structured JSON fallback to ungrounded structured JSON:', groundingErr?.message || groundingErr);
            response = await ai.models.generateContent({
                model: MODEL,
                contents: prompt,
                config: {
                    systemInstruction: SYSTEM_INSTRUCTION,
                    responseMimeType: 'application/json',
                    responseJsonSchema: guideResponseSchema
                }
            });
            webSearchUsed = false;
        }

        const parsed = parseJsonSafely(response.text);

        if (!Array.isArray(parsed.src) || parsed.src.length === 0) {
            const groundedLinks = extractGroundedSources(response);
            if (groundedLinks.length > 0) {
                parsed.src = groundedLinks.slice(0, 3);
            }
        }

        const managedStatus = lookupManagedStatus(query) ?? lookupManagedStatus(parsed.name);
        if (managedStatus !== null) {
            parsed.m = managedStatus ? 1 : 0;
        }

        const costEstimate = computeCostEstimate(response, webSearchUsed);
        usageTotals.uncachedCalls += 1;
        usageTotals.inputTokens += costEstimate.inputTokens;
        usageTotals.outputTokens += costEstimate.outputTokens;
        usageTotals.searchQueries += costEstimate.searchQueries;
        usageTotals.estimatedUsd = Number((usageTotals.estimatedUsd + costEstimate.totalCostUsd).toFixed(6));

        const meta = {
            model: MODEL,
            liveGenerated: true,
            cached: false,
            webSearchUsed,
            costEstimate,
            usageTotals
        };

        // Save under normalized query key AND normalized provider name key
        const record = {
            cachedAt: new Date().toISOString(),
            guide: parsed,
            meta: {
                model: MODEL,
                liveGenerated: true,
                webSearchUsed,
                costEstimate
            }
        };
        if (cacheKey) generatedCache[cacheKey] = record;
        const nameKey = normalizeKey(parsed.name);
        if (nameKey && nameKey !== cacheKey) generatedCache[nameKey] = record;
        saveCache();

        return res.json({ guide: parsed, meta });
    } catch (err) {
        console.error('Guide generation error:', err);
        return res.status(500).json({
            error: err?.message || 'Failed to generate OAuth guide.'
        });
    }
});

app.listen(PORT, () => {
    console.log(`OAuth Path Finder running at http://localhost:${PORT} (AI enabled: ${Boolean(API_KEY)})`);
});