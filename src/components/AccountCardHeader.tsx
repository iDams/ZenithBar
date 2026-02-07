/**
 * AccountCardHeader - Componente de encabezado para tarjetas de cuenta
 *
 * Muestra la información visual de una cuenta de usuario:
 * - Avatar (foto o iniciales)
 * - Nombre de pantalla
 * - Badge del plan (tier)
 * - Email
 * - Última actualización
 * - Mensajes de error
 */
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { AlertCircle } from "lucide-react";
import { TimeAgo } from "./TimeAgo";

/**
 * Props del componente
 */
interface AccountCardHeaderProps {
    displayName: string;        // Nombre a mostrar (ej: "Juan Pérez")
    email?: string;              // Email de la cuenta
    picture?: string;            // URL de la foto de perfil
    plan?: string;               // Tipo de plan/subscription (ej: "FREE", "PRO")
    error?: string;              // Mensaje de error si existe
    subtitle?: string;           // Subtítulo opcional
    showAvatar?: boolean;        // Si mostrar el avatar (default: true)
    lastUpdate?: Date | string | number;  // Timestamp de última actualización
}

export function AccountCardHeader({
    displayName,
    email,
    picture,
    plan,
    error,
    subtitle,
    showAvatar = true,
    lastUpdate
}: AccountCardHeaderProps) {

    /**
     * Genera las iniciales a partir del nombre
     * Ej: "Marco Astorga" → "MA"
     * Ej: "Juan" → "JU" (primera letra + primeras 2 letras si hay solo un nombre)
     */
    const getInitials = (name: string) => {
        if (!name) return '??';
        return name
            .split(' ')                    // Divide por espacios: ["Marco", "Astorga"]
            .map(n => n[0])                // Toma primera letra de cada palabra: ["M", "A"]
            .slice(0, 2)                   // Máximo 2 letras
            .join('')                      // Une: "MA"
            .toUpperCase();                // Mayúsculas
    };

    return (
        <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
            {/* --- AVATAR --- */}
            {showAvatar && (
                <Avatar className="h-9 w-9 border border-white/10 ring-1 ring-black/5 bg-indigo-500/10 transition-all shrink-0">
                    {picture ? (
                        // Si hay foto: mostrar la imagen
                        <AvatarImage src={picture} alt={email || displayName} className="object-cover" />
                    ) : (
                        // Si no hay foto: mostrar iniciales generadas
                        <AvatarFallback className="text-indigo-500 bg-indigo-50 text-xs font-medium">
                            {getInitials(displayName)}
                        </AvatarFallback>
                    )}
                </Avatar>
            )}

            {/* --- INFO DE LA CUENTA (columna derecha) --- */}
            <div className="flex flex-col min-w-0 flex-1 justify-center space-y-0.5">
                {/* Fila 1: Nombre + Badge del plan */}
                <div className="flex flex-wrap items-center gap-x-1.0 gap-y-0.5 min-w-0">
                    <span className="font-semibold text-[13px] truncate leading-normal tracking-tight">
                        {displayName}
                    </span>
                    {plan && (
                        // Badge del tipo de plan (ej: FREE, PRO, STANDARD)
                        <Badge variant="secondary" className="text-[10px] px-2 py-0 h-4 uppercase font-bold opacity-100 shadow-sm border border-black/5 dark:border-white/10 shrink-0 ml-2">
                            {plan}
                        </Badge>
                    )}
                </div>

                {/* Fila 2: Email (solo si no hay error y email es diferente al nombre) */}
                {!error && email && email !== displayName && (
                    <span className="text-[11px] text-muted-foreground truncate opacity-80 leading-normal" title={email}>
                        {email}
                    </span>
                )}

                {/* Fila 3: Última actualización (solo si no hay error) */}
                {lastUpdate && !error && (
                    <div className="text-[9px] text-muted-foreground/50 flex items-center gap-1 leading-normal font-medium mt-0.5">
                        <span>Last refresh:</span>
                        <TimeAgo date={lastUpdate} prefix="" />
                    </div>
                )}

                {/* Fila 4: Error o Subtítulo (mutuamente exclusivo) */}
                {error ? (
                    // Prioridad: mostrar error si existe
                    <p className="text-[10px] text-red-500 flex items-center gap-1 mt-0.5">
                        <AlertCircle className="w-3 h-3" />
                        {error}
                    </p>
                ) : subtitle && !lastUpdate ? (
                    // Si no hay error ni lastUpdate, mostrar subtítulo
                    <p className="text-[10px] text-muted-foreground opacity-70 mt-0.5">{subtitle}</p>
                ) : null}
            </div>
        </div>
    );
}
