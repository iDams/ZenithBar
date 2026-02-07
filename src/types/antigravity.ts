export interface QuotaModel {
    percentage: number;
    resetTime: string;
    displayName: string;
}

export interface Account {
    id: string;
    email: string;
    name: string;
    picture: string;
    plan?: string;
    quota?: Record<string, QuotaModel>;
    updatedAt?: string;
}
