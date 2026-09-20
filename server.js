const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// Load the Omni Core Database
const dbPath = path.join(__dirname, 'packages', 'budget-ai', 'v_omni_core_database.json');
let omniCore = {};
try {
    omniCore = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    console.log('Omni Core Database Loaded Successfully. Nodes:', omniCore.Total_Nodes_Estimated);
} catch(e) {
    console.error('Failed to load Omni Core Database:', e);
}

// API Routes
app.get('/api/omni-core', (req, res) => {
    res.json(omniCore);
});

app.get('/api/countries', (req, res) => {
    if (omniCore.Countries) {
        res.json(Object.keys(omniCore.Countries));
    } else {
        res.json([]);
    }
});

app.get('/api/search', (req, res) => {
    const query = (req.query.q || '').toLowerCase();
    const results = [];
    
    if(!query) return res.json([]);

    // Deep search through venues, setups, personas, cities, and country matrices
    for (const [countryName, dbArr] of Object.entries(omniCore.Countries || {})) {
        if (!Array.isArray(dbArr) || !dbArr.length) continue;

        // Structure A: Array of cities (e.g. Vietnam: 1000 cities)
        if (dbArr.length > 1 || (dbArr[0] && dbArr[0].City_Name)) {
            for (const city of dbArr) {
                const cityName = (city.City_Name || '').toLowerCase();
                const vector = (city.Vector_Profile || '').toLowerCase();
                const secrets = (city.Tier3_Expert_Secrets || '').toLowerCase();
                const hubs = (city.Social_Hubs_NonAdult || '').toLowerCase();
                if (cityName.includes(query) || vector.includes(query) || secrets.includes(query) || hubs.includes(query)) {
                    results.push({ type: 'City & Hub', country: countryName, data: city });
                    if (results.length >= 50) break;
                }
            }
            if (results.length >= 50) break;
            continue;
        }

        const db = dbArr[0];
        if (!db || typeof db !== 'object') continue;

        // Structure B: Regional_Micro_Mapping (Philippines, Japan, China)
        if (Array.isArray(db.Regional_Micro_Mapping)) {
            for (const v of db.Regional_Micro_Mapping) {
                const name = (v.Name || '').toLowerCase();
                const loc = (v.Location || '').toLowerCase();
                const mech = (v.Core_Mechanic || '').toLowerCase();
                if (name.includes(query) || loc.includes(query) || mech.includes(query)) {
                    results.push({ type: 'Venue', country: countryName, data: v });
                    if (results.length >= 50) break;
                }
            }
        }
        if (results.length >= 50) break;

        // Defenses across all formats
        const defenseKeys = Object.keys(db).filter(k => k.toLowerCase().includes('defense'));
        for (const dk of defenseKeys) {
            if (Array.isArray(db[dk])) {
                for (const d of db[dk]) {
                    const threat = (d.Threat || '').toLowerCase();
                    const proto = (d.Counter_Protocol || '').toLowerCase();
                    if (threat.includes(query) || proto.includes(query)) {
                        results.push({ type: 'Defense Protocol', country: countryName, data: d });
                        if (results.length >= 50) break;
                    }
                }
            }
            if (results.length >= 50) break;
        }
        if (results.length >= 50) break;

        // Structure C: Tier / Lore / Matrix structures (Thailand, China, etc.)
        for (const [key, val] of Object.entries(db)) {
            if (['Country', 'Data_Volume_Status', 'Regional_Micro_Mapping'].includes(key)) continue;
            if (key.toLowerCase().includes('defense')) continue;

            if (Array.isArray(val)) {
                for (const item of val) {
                    const str = JSON.stringify(item).toLowerCase();
                    if (str.includes(query)) {
                        results.push({ type: key, country: countryName, data: item });
                        if (results.length >= 50) break;
                    }
                }
            } else if (val && typeof val === 'object') {
                const str = JSON.stringify(val).toLowerCase();
                if (str.includes(query)) {
                    results.push({ type: key, country: countryName, data: val });
                    if (results.length >= 50) break;
                }
            }
            if (results.length >= 50) break;
        }
        if (results.length >= 50) break;
    }

    res.json(results.slice(0, 50)); // Return top 50 matches
});

app.listen(PORT, () => {
    console.log(`v_omni Emperor Core Dashboard running on http://localhost:${PORT}`);
});
