import express from 'express';
import { getEnabledProviders, ProviderConfig } from './provider-manager';
import { OpenAI } from 'openai';

const router = express.Router();

// Helper to create client based on provider type
function createClient(provider: ProviderConfig) {
    // Determine base URL
    let baseURL = provider.baseUrl;

    // Auto-configure known providers if base URL is missing
    if (!baseURL) {
        switch (provider.type) {
            case 'groq': baseURL = 'https://api.groq.com/openai/v1'; break;
            case 'cerebras': baseURL = 'https://api.cerebras.ai/v1'; break;
            case 'deepseek': baseURL = 'https://api.deepseek.com'; break;
            case 'qwen': baseURL = 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1'; break;
            case 'lmstudio': baseURL = 'http://localhost:1234/v1'; break;
            // OpenAI is default
        }
    }

    return new OpenAI({
        apiKey: provider.apiKey,
        baseURL: baseURL
    });
}

// Failover Logic
async function tryProvider(provider: ProviderConfig, body: any) {
    console.log(`[NEXUS] 🔄 Routing to: ${provider.name} (${provider.type})`);

    const client = createClient(provider);

    try {
        const isStream = body.stream === true;

        const completion = await client.chat.completions.create({
            model: provider.model, // Force configured model
            messages: body.messages,
            stream: isStream,
            temperature: body.temperature,
            max_tokens: body.max_tokens,
            top_p: body.top_p,
            tools: body.tools,
            tool_choice: body.tool_choice
        });

        console.log(`[NEXUS] ✅ Success: ${provider.name}`);
        return { success: true, data: completion, isStream };
    } catch (e: any) {
        console.warn(`[NEXUS] ❌ Failed: ${provider.name} - ${e.message}`);
        return { success: false, error: e };
    }
}


let nexusApiKey = "";
let sharedSettings: any = null;

export function initializeRouter(settings: any) {
    sharedSettings = settings;
    console.log('[NEXUS] Router initialized with shared settings');
}

export function setNexusKey(key: string) {
    nexusApiKey = key;
}

export function setSystemPrompt(prompt: string) {
    // Only for compatibility or if we still want to log it
    console.log(`[NEXUS] System Prompt update request received (${prompt.length} chars)`);
}

// Global counter for Round Robin load balancing
let atomicCounter = 0;

router.post('/chat/completions', async (req, res) => {
    // 1. Validate Service Key
    const authHeader = req.headers.authorization;
    if (!nexusApiKey || !authHeader || authHeader !== `Bearer ${nexusApiKey}`) {
        return res.status(401).json({
            error: {
                message: "Invalid or missing Bearer token. Please check your Nexus API Key.",
                type: "invalid_request_error",
                code: 401
            }
        });
    }

    // 1.5 Inject Global System Prompt
    const currentPrompt = sharedSettings?.nexusSystemPrompt || "";
    if (currentPrompt && req.body.messages && Array.isArray(req.body.messages)) {
        console.log(`[NEXUS] Injecting System Prompt: "${currentPrompt.substring(0, 40)}..."`);
        // Strategy: Always prepend. 
        req.body.messages = [
            { role: 'system', content: currentPrompt },
            ...req.body.messages
        ];
    }

    // 2. Get Active Providers
    const providers = getEnabledProviders();
    if (providers.length === 0) {
        return res.status(503).json({
            error: {
                message: "No active providers in Zenith Nexus. Please add and enable a provider.",
                type: "service_unavailable",
                code: 503
            }
        });
    }

    // 3. Load Balancing Strategy (Round Robin + Failover)
    // We rotate the starting provider based on a counter to distribute load.
    // If the chosen provider fails, we continue down the list (wrapping around).
    const startIndex = atomicCounter % providers.length;
    atomicCounter++;

    const orderedProviders = [
        ...providers.slice(startIndex),
        ...providers.slice(0, startIndex)
    ];

    let lastError = null;

    for (const provider of orderedProviders) {
        const result = await tryProvider(provider, req.body);

        if (result.success) {
            // Handle Streaming
            if (result.isStream) {
                res.setHeader('Content-Type', 'text/event-stream');
                res.setHeader('Cache-Control', 'no-cache');
                res.setHeader('Connection', 'keep-alive');

                const stream = result.data as AsyncIterable<any>;
                for await (const chunk of stream) {
                    res.write(`data: ${JSON.stringify(chunk)}\n\n`);
                }
                res.write('data: [DONE]\n\n');
                res.end();
                return;
            }

            // Handle Normal Response
            const responseData: any = { ...result.data };

            // Standardize Model Name
            // Some clients (like Aider/Cursor) get confused if the returned model
            // doesn't match the requested model (e.g. they asked for 'nexus' but got 'llama3').
            if (responseData.model && req.body.model) {
                responseData.model = req.body.model;
            }

            return res.json(responseData);
        }

        lastError = result.error;
        // Continue to next provider...
    }

    // 4. All Failed
    return res.status(502).json({
        error: {
            message: "All providers failed. Last error: " + (lastError?.message || "Unknown"),
            type: "bad_gateway",
            code: 502
        }
    });
});

export const nexusRouter = router;
