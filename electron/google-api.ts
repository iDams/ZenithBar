
import { v4 as uuidv4 } from 'uuid';

const CLIENT_ID = '1071006060591-tmhssin2h21lcre235vtolojh4g403ep.apps.googleusercontent.com';
const CLIENT_SECRET = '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';
const REDIRECT_URI = 'http://localhost:8888/oauth-callback';
const USER_AGENT = 'antigravity/1.11.3 Darwin/arm64';

export interface Account {
    id: string;
    email: string;
    name: string;
    picture: string;
    token: any;
    plan?: string;
    quota?: any;
    updatedAt?: string;
    activeForCLI?: boolean;
}

export function getAuthUrl() {
    const scopes = [
        'https://www.googleapis.com/auth/cloud-platform',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/cclog',
        'https://www.googleapis.com/auth/experimentsandconfigs',
    ].join(' ');

    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        response_type: 'code',
        scope: scopes,
        access_type: 'offline',
        prompt: 'consent',
        include_granted_scopes: 'true'
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCode(code: string) {
    const params = new URLSearchParams({
        client_id: CLIENT_ID, client_secret: CLIENT_SECRET, code,
        redirect_uri: REDIRECT_URI, grant_type: 'authorization_code'
    });
    const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
}

export async function refreshToken(refresh_token: string) {
    const params = new URLSearchParams({
        client_id: CLIENT_ID, client_secret: CLIENT_SECRET, refresh_token,
        grant_type: 'refresh_token'
    });
    const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
}

async function fetchUserStatus(token: string) {
    try {
        const res = await fetch('https://cloudcode-pa.googleapis.com/v1internal:getUserStatus', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'User-Agent': USER_AGENT, 'Content-Type': 'application/json' },
            body: JSON.stringify({ metadata: { ideType: 'ANTIGRAVITY' } })
        });
        if (res.status === 401) throw new Error('UNAUTHENTICATED');
        if (res.ok) {
            const text = await res.text();
            try {
                const d = JSON.parse(text);
                return d.userStatus?.planStatus?.planInfo?.preferredName || d.userStatus?.planStatus?.planInfo?.planName;
            } catch (e) { }
        }
    } catch (e: any) {
        if (e.message === 'UNAUTHENTICATED') throw e;
    }
    return null;
}

async function fetchProject(token: string) {
    const res = await fetch('https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'User-Agent': USER_AGENT, 'Content-Type': 'application/json' },
        body: JSON.stringify({ metadata: { ideType: 'ANTIGRAVITY' } })
    });

    if (res.status === 401) throw new Error('UNAUTHENTICATED');

    const text = await res.text();
    let d: any = {};
    try {
        d = JSON.parse(text);
    } catch (e) {
        return { project: null, plan: 'Basic' };
    }

    let plan = 'Basic';
    const tierId = d.currentTier?.id || '';
    const hasPaidTier = !!d.paidTier;

    if (hasPaidTier || tierId === 'g1-pro-tier' || tierId.includes('pro') || tierId.includes('paid')) {
        plan = 'Pro';
    } else if (d.userStatus?.planStatus?.planInfo?.preferredName?.toLowerCase().includes('pro')) {
        plan = 'Pro';
    }

    if (res.ok) {
        return { project: d.cloudaicompanionProject, plan };
    }
    return { project: null, plan };
}

export async function fetchQuota(token: string) {
    const { project, plan: loadPlan } = await fetchProject(token);
    let plan = loadPlan;

    if (!plan || plan.toLowerCase() === 'basic') {
        const extraPlan = await fetchUserStatus(token);
        if (extraPlan) plan = extraPlan;
    }

    const body: any = {};
    if (project) body.project = project;

    const resModels = await fetch('https://cloudcode-pa.googleapis.com/v1internal:fetchAvailableModels', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'User-Agent': USER_AGENT, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });

    const quotas: any = {};
    if (resModels.ok) {
        const data = await resModels.json();
        if (data.models) {
            for (const [k, v] of Object.entries(data.models) as any) {
                const isGemini = k.includes('gemini');
                const isRelevantGemini = isGemini && k.includes('gemini-3');
                const isClaude = k.includes('claude');
                const isGpt = k.includes('gpt');

                if (v.quotaInfo && (isRelevantGemini || isClaude || isGpt)) {
                    quotas[k] = {
                        percentage: Math.floor((v.quotaInfo.remainingFraction ?? 0) * 100),
                        resetTime: v.quotaInfo.resetTime,
                        displayName: v.displayName || k.split('/').pop()?.replace(/-/g, ' ')
                    };
                }
            }
        }
    }

    return { quotas, plan: plan || 'Basic' };
}

export async function syncAccount(acc: Account) {
    try {
        const now = Math.floor(Date.now() / 1000);
        if (acc.token.expiry_timestamp && acc.token.refresh_token && acc.token.expiry_timestamp < (now + 300)) {
            const newToken = await refreshToken(acc.token.refresh_token);
            acc.token = { ...acc.token, ...newToken };
            if (newToken.expires_in) {
                acc.token.expiry_timestamp = Math.floor(Date.now() / 1000) + newToken.expires_in;
            }
        }

        const { quotas, plan } = await fetchQuota(acc.token.access_token);
        acc.quota = quotas;
        acc.plan = plan;
        return acc;
    } catch (e: any) {
        if (e.message === 'UNAUTHENTICATED' && acc.token.refresh_token) {
            const newToken = await refreshToken(acc.token.refresh_token);
            acc.token = { ...acc.token, ...newToken };
            if (newToken.expires_in) {
                acc.token.expiry_timestamp = Math.floor(Date.now() / 1000) + newToken.expires_in;
            }
            const { quotas, plan } = await fetchQuota(acc.token.access_token);
            acc.quota = quotas;
            acc.plan = plan;
            return acc;
        }
        throw e;
    }
}
