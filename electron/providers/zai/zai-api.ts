import axios from 'axios';
import { ZaiAPIRegion, ZaiQuota, ZaiLimitEntry } from './zai-types';

const REGION_CONFIG = {
    'global': 'https://api.z.ai',
    'bigmodel-cn': 'https://open.bigmodel.cn'
};

const QUOTA_PATH = 'api/monitor/usage/quota/limit';

export async function fetchZaiQuota(apiKey: string, region: ZaiAPIRegion = 'global'): Promise<ZaiQuota> {
    const baseURL = REGION_CONFIG[region];
    const url = `${baseURL}/${QUOTA_PATH}`;

    try {
        const response = await axios.get(url, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Accept': 'application/json'
            },
            timeout: 10000 // 10 second timeout
        });

        const { data, code, success } = response.data;
        if (!success || code !== 200) {
            throw new Error(response.data.msg || 'API Error');
        }

        const limits = data.limits || [];
        const planName = data.planName || data.plan || data.plan_type || data.packageName;

        let tokenLimit: ZaiLimitEntry | undefined;
        let timeLimit: ZaiLimitEntry | undefined;

        for (const limit of limits) {
            const entry: ZaiLimitEntry = {
                type: limit.type,
                unit: limit.unit,
                number: limit.number,
                usage: limit.usage,
                currentValue: limit.currentValue,
                remaining: limit.remaining,
                percentage: limit.percentage,
                nextResetTime: limit.nextResetTime ? new Date(limit.nextResetTime).toISOString() : undefined
            };

            if (entry.type === 'TOKENS_LIMIT') tokenLimit = entry;
            else if (entry.type === 'TIME_LIMIT') timeLimit = entry;
        }

        return {
            planName,
            tokenLimit,
            timeLimit
        };
    } catch (error: any) {
        console.error(`[Zai API] Error fetching quota for region ${region}:`, error.message);
        throw error;
    }
}
