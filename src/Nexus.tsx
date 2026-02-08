import { useEffect } from 'react';

export default function Nexus() {
    useEffect(() => {
        // Redirect to providers page
        window.location.hash = '#nexus-providers';
    }, []);

    return null;
}
