
const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');

// Configuration
const HOME_DIR = os.homedir();
const CREDS_DIR = path.join(HOME_DIR, '.gemini');
const LEGACY_CREDS = path.join(CREDS_DIR, 'oauth_creds.json');

// API Endpoints
const API_BASE = 'cloudcode-pa.googleapis.com';
const LOAD_CODE_ASSIST_PATH = '/v1internal:loadCodeAssist';
const RETRIEVE_QUOTA_PATH = '/v1internal:retrieveUserQuota';

async function main() {
    console.log('--- Gemini API Dump Tool ---');

    console.log(`Reading credentials from: ${LEGACY_CREDS}`);
    if (!fs.existsSync(LEGACY_CREDS)) {
        console.error('Error: Credentials file not found.');
        return;
    }

    try {
        const credsRaw = fs.readFileSync(LEGACY_CREDS, 'utf8');
        const creds = JSON.parse(credsRaw);
        const accessToken = creds.access_token;

        if (!accessToken) {
            console.error('Error: No access token found in credentials.');
            return;
        }

        console.log('Access Token found. Fetching Code Assist Status...');

        // 1. Load Code Assist Status
        const codeAssist = await fetchJson(API_BASE, LOAD_CODE_ASSIST_PATH, accessToken);
        console.log('Code Assist Status:', JSON.stringify(codeAssist, null, 2));

        const tier = codeAssist.tier;
        let projectId = codeAssist.projectId;

        // 2. Discover Project ID if missing (Mocking logic for script simplicity, or trying listing)
        if (!projectId) {
            console.log('No Project ID in status. Attempting to list projects...');
            const projects = await fetchJson('cloudresourcemanager.googleapis.com', '/v1/projects', accessToken, 'GET');
            if (projects && projects.projects && projects.projects.length > 0) {
                projectId = projects.projects[0].projectId;
                console.log(`Discovered Project ID: ${projectId}`);
            } else {
                console.log('Could not discover project ID.');
            }
        }

        // 3. Retrieve User Quota
        console.log(`Fetching Quota for Project: ${projectId || 'NONE'}...`);
        const quotaPayload = projectId ? { project: projectId } : {};
        const quota = await fetchJson(API_BASE, RETRIEVE_QUOTA_PATH, accessToken, 'POST', quotaPayload);

        console.log('User Quota:', JSON.stringify(quota, null, 2));

        // 4. Save to file
        const dump = {
            timestamp: new Date().toISOString(),
            credentialsPath: LEGACY_CREDS,
            codeAssistStatus: codeAssist,
            discoveredProjectId: projectId,
            quota: quota
        };

        const outputFile = path.join(process.cwd(), 'gemini_api_dump.json');
        fs.writeFileSync(outputFile, JSON.stringify(dump, null, 2));
        console.log(`\n✅ Full dump saved to: ${outputFile}`);

    } catch (e) {
        console.error('An error occurred:', e);
    }
}

function fetchJson(hostname, path, token, method = 'POST', body = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname,
            path,
            method,
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                if (res.statusCode >= 400) {
                    console.error(`API Error (${res.statusCode}) on ${path}: ${data}`);
                }
                try {
                    resolve(data ? JSON.parse(data) : {});
                } catch (e) {
                    resolve({ raw: data });
                }
            });
        });

        req.on('error', (e) => reject(e));

        if (body) {
            req.write(JSON.stringify(body));
        } else if (method === 'POST') {
            // Some endpoints might expect empty object
            req.write('{}');
        }

        req.end();
    });
}

main();
