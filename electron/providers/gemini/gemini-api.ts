import { GeminiStatusSnapshot, GeminiModelQuota } from './gemini-types';

export class GeminiApi {
    // API endpoints from CodexBar
    private quotaEndpoint = 'https://cloudcode-pa.googleapis.com/v1internal:retrieveUserQuota';
    private loadCodeAssistEndpoint = 'https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist';
    private projectsEndpoint = 'https://cloudresourcemanager.googleapis.com/v1/projects';

    async loadCodeAssistStatus(accessToken: string): Promise<{ tier: string | null; projectId: string | null;[key: string]: any }> {
        try {
            const response = await fetch(this.loadCodeAssistEndpoint, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    metadata: {
                        ideType: 'GEMINI_CLI',
                        pluginType: 'GEMINI'
                    }
                })
            });

            if (!response.ok) {
                console.error('[GeminiApi] loadCodeAssist failed:', response.status);
                return { tier: null, projectId: null };
            }

            const data = await response.json();

            // Extract tier and projectId from response
            const tier = data.billingTier || data.tier || null;
            const projectId = data.projectId || null;

            console.log('[GeminiApi] loadCodeAssist response raw:', JSON.stringify(data));

            // Return everything, prioritizing known fields but keeping raw
            return {
                tier,
                projectId,
                ...data // Spread all other properties
            };
        } catch (e) {
            console.error('[GeminiApi] loadCodeAssist error:', e);
            return { tier: null, projectId: null, error: String(e) };
        }
    }

    async discoverGeminiProjectId(accessToken: string): Promise<string | null> {
        try {
            const response = await fetch(this.projectsEndpoint, {
                headers: {
                    'Authorization': `Bearer ${accessToken}`
                }
            });

            if (!response.ok) {
                return null;
            }

            const data = await response.json();
            const projects = data.projects || [];

            // Look for Gemini CLI projects
            for (const project of projects) {
                const projectId = project.projectId || project.name?.split('/').pop();
                if (!projectId) continue;

                // Check for gen-lang-client prefix (Gemini CLI projects)
                if (projectId.startsWith('gen-lang-client')) {
                    return projectId;
                }

                // Check for generative-language label
                if (project.labels?.['generative-language']) {
                    return projectId;
                }
            }

            // Fallback to first project if any
            if (projects.length > 0) {
                return projects[0].projectId || projects[0].name?.split('/').pop() || null;
            }

            return null;
        } catch (e) {
            console.error('[GeminiApi] discoverGeminiProjectId error:', e);
            return null;
        }
    }

    async retrieveUserQuota(accessToken: string, projectId: string | null): Promise<GeminiStatusSnapshot> {
        try {
            // Correct payload structure based on CodexBar
            // It sends {"project": "ID"} or "{}" if no project
            // It does NOT send metadata for quota endpoint
            const body: any = {};
            if (projectId) {
                body.project = projectId;
            }

            console.log('[GeminiApi] retrieveUserQuota payload:', JSON.stringify(body));

            const response = await fetch(this.quotaEndpoint, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(body)
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error(`[GeminiApi] retrieveUserQuota failed: ${response.status} - ${errorText}`);
                throw new Error(`HTTP ${response.status}: ${errorText}`);
            }

            const data = await response.json();
            const rawText = JSON.stringify(data, null, 2);

            // Parse quota response
            const buckets = data.buckets || [];

            if (buckets.length === 0) {
                return {
                    modelQuotas: [],
                    rawText,
                    error: 'No quota buckets in response'
                };
            }

            // Group quotas by model, keeping lowest per model (usually input tokens)
            const modelQuotaMap: Map<string, { fraction: number; resetTime?: string }> = new Map();

            for (const bucket of buckets) {
                const modelId = bucket.modelId;
                const fraction = bucket.remainingFraction;

                if (!modelId || fraction === undefined) continue;

                const existing = modelQuotaMap.get(modelId);
                if (!existing || fraction < existing.fraction) {
                    modelQuotaMap.set(modelId, {
                        fraction,
                        resetTime: bucket.resetTime
                    });
                }
            }

            // Convert to sorted array
            const quotas: GeminiModelQuota[] = Array.from(modelQuotaMap.entries())
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([modelId, info]) => ({
                    modelId,
                    percentLeft: info.fraction * 100,
                    resetTime: info.resetTime,
                    resetDescription: this.formatResetTime(info.resetTime)
                }));

            return {
                modelQuotas: quotas,
                rawText
            };
        } catch (e) {
            console.error('[GeminiApi] retrieveUserQuota error:', e);
            return {
                modelQuotas: [],
                rawText: '',
                error: `Quota API access failed: ${e}`
            };
        }
    }

    private formatResetTime(isoString?: string): string | undefined {
        if (!isoString) return undefined;

        try {
            const resetDate = new Date(isoString);
            const now = new Date();
            const intervalMs = resetDate.getTime() - now.getTime();

            if (intervalMs <= 0) {
                return 'Resets soon';
            }

            const hours = Math.floor(intervalMs / (1000 * 60 * 60));
            const minutes = Math.floor((intervalMs % (1000 * 60 * 60)) / (1000 * 60));

            if (hours > 0) {
                return `Resets in ${hours}h`;
            } else if (minutes > 0) {
                return `Resets in ${minutes}m`;
            } else {
                return 'Resets soon';
            }
        } catch (e) {
            return 'Resets soon';
        }
    }
}
