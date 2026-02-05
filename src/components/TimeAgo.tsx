import { useState, useEffect } from 'react';

interface TimeAgoProps {
    date?: string | number | Date;
    className?: string;
    prefix?: string;
}

export function TimeAgo({ date, className, prefix = 'Updated' }: TimeAgoProps) {
    const [timeAgo, setTimeAgo] = useState<string>('just now');

    useEffect(() => {
        if (!date) {
            setTimeAgo('never');
            return;
        }

        const updateTime = () => {
            const d = new Date(date);
            if (isNaN(d.getTime())) {
                setTimeAgo('just now');
                return;
            }
            const now = new Date();
            const seconds = Math.floor((now.getTime() - d.getTime()) / 1000);

            if (seconds < 0) {
                setTimeAgo('just now');
                return;
            }

            if (seconds < 10) {
                setTimeAgo('just now');
            } else if (seconds < 60) {
                setTimeAgo(`${seconds}s ago`);
            } else if (seconds < 3600) {
                const minutes = Math.floor(seconds / 60);
                setTimeAgo(`${minutes}m ago`);
            } else if (seconds < 86400) {
                const hours = Math.floor(seconds / 3600);
                setTimeAgo(`${hours}h ago`);
            } else {
                const days = Math.floor(seconds / 86400);
                setTimeAgo(`${days}d ago`);
            }
        };

        updateTime();

        // Check every 10 seconds to keep it snappy for recent updates
        const interval = setInterval(updateTime, 10000);
        return () => clearInterval(interval);
    }, [date]);

    return (
        <span className={className}>
            {prefix} {timeAgo}
        </span>
    );
}
