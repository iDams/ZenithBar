export interface GeminiModelQuota {
    modelId: string;
    percentLeft: number;
    resetTime?: string;
    resetDescription?: string;
}

export interface GeminiStatusSnapshot {
    modelQuotas: GeminiModelQuota[];
    rawText: string;
    accountEmail?: string;
    accountName?: string;
    accountPlan?: string;
    lastUpdate?: number; // Timestamp of last fetch
    lowestPercentLeft?: number;
    accountId?: string;
    accountPicture?: string;
    error?: string;
    isDefault?: boolean;
}

export interface OAuthCredentials {
    accessToken?: string;
    idToken?: string;
    refreshToken?: string;
    expiryDate?: number; // timestamp ms
}

export interface OAuthClientCredentials {
    clientId: string;
    clientSecret: string;
}

export interface CodeAssistStatus {
    tier?: string;
    projectId?: string;
}
