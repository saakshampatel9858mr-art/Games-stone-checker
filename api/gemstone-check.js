const GEMSTONE_MAP = {
  Sun: { gemstone: 'Ruby (Manik)', metal: 'Gold or Copper', finger: 'Ring finger', day: 'Sunday' },
  Moon: { gemstone: 'Pearl (Moti)', metal: 'Silver', finger: 'Little finger', day: 'Monday' },
  Mars: { gemstone: 'Red Coral (Moonga)', metal: 'Gold or Copper', finger: 'Ring finger', day: 'Tuesday' },
  Mercury: { gemstone: 'Emerald (Panna)', metal: 'Gold or Silver', finger: 'Little finger', day: 'Wednesday' },
  Jupiter: { gemstone: 'Yellow Sapphire (Pukhraj)', metal: 'Gold', finger: 'Index finger', day: 'Thursday' },
  Venus: { gemstone: 'Diamond (Heera) or White Sapphire', metal: 'Gold or Silver/Platinum', finger: 'Middle finger', day: 'Friday' },
  Saturn: { gemstone: 'Blue Sapphire (Neelam)', metal: 'Silver or Panchdhatu', finger: 'Middle finger', day: 'Saturday' },
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Only POST allowed' });
  }

  try {
    const { year, month, day, hour, minute, city, lat, lng, tz_str } = req.body;

    if (!year || !month || !day || hour === undefined || minute === undefined) {
      return res.status(400).json({ error: 'Missing date/time fields.' });
    }
    if (!city && (lat === undefined || lng === undefined)) {
      return res.status(400).json({ error: 'Provide city, or lat and lng.' });
    }

    const FREE_ASTRO_API_KEY = process.env.FREE_ASTRO_API_KEY;
    if (!FREE_ASTRO_API_KEY) {
      return res.status(500).json({ error: 'Server missing FREE_ASTRO_API_KEY.' });
    }

    const apiResponse = await fetch('https://api.freeastroapi.com/api/v2/vedic/strength', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': FREE_ASTRO_API_KEY,
      },
      body: JSON.stringify({
        year, month, day, hour, minute,
        city, lat, lng,
        tz_str: tz_str || 'AUTO',
        ayanamsha: 'lahiri',
        house_system: 'whole_sign',
        node_type: 'mean',
      }),
    });

    if (!apiResponse.ok) {
      const errText = await apiResponse.text();
      return res.status(apiResponse.status).json({ error: 'Astrology API failed', details: errText });
    }

    const data = await apiResponse.json();
    const shadbala = data.shadbala;
    if (!shadbala) {
      return res.status(502).json({ error: 'Unexpected API response.' });
    }

    let weakest = null;
    for (const [planet, values] of Object.entries(shadbala)) {
      if (!weakest || values.ratio < weakest.ratio) {
        weakest = { planet, ratio: values.ratio };
      }
    }

    return res.status(200).json({
      weakest_planet: weakest.planet,
      strength_ratio: weakest.ratio,
      recommendation: GEMSTONE_MAP[weakest.planet],
      debug_all_planets: Object.fromEntries(
        Object.entries(shadbala).map(([p, v]) => [p, v.ratio])
      ),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}
