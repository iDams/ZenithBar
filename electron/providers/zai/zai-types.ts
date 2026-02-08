export type ZaiAPIRegion = 'global' | 'bigmodel-cn';

export interface ZaiAccount {
    id: string;
    label: string;
    apiKey: string;
    region: ZaiAPIRegion;
    quota?: ZaiQuota;
    updatedAt?: string;
}

export interface ZaiLimitEntry {
    type: 'TOKENS_LIMIT' | 'TIME_LIMIT';
    unit: number; // 1: days, 3: hours, 5: minutes
    number: number;
    usage: number;
    currentValue: number;
    remaining: number;
    percentage: number;
    nextResetTime?: string; // ISO string
}

export interface ZaiQuota {
    planName?: string;
    tokenLimit?: ZaiLimitEntry;
    timeLimit?: ZaiLimitEntry;
}

export interface ZaiStatus {
    accounts: ZaiAccount[];
    loading: boolean;
}
