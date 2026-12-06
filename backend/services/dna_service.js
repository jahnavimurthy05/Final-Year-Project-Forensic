// Full 24-SNP HIrisPlex panel (6 eye-color SNPs + 22 hair-color SNPs, with overlap).
// Allele conventions match backend/checkpoints/hirisplex_s_coefficients.json and
// predict_traits.py's _GENOTYPE_DOSAGE_OVERRIDE (for rs12913832 & rs1800407).
export const SNP_MARKERS = [
  // Primary eye & pigmentation SNPs
  { marker: "rs12913832", alleles: ["AA", "AG", "GG"], weights: [0.40, 0.35, 0.25] },
  { marker: "rs1800407",  alleles: ["CC", "CG", "GG"], weights: [0.75, 0.20, 0.05] },
  { marker: "rs16891982", alleles: ["CC", "CG", "GG"], weights: [0.25, 0.35, 0.40] },
  { marker: "rs12896399", alleles: ["TT", "TG", "GG"], weights: [0.35, 0.40, 0.25] },
  { marker: "rs1393350",  alleles: ["CC", "CT", "TT"], weights: [0.55, 0.35, 0.10] },
  { marker: "rs12203592", alleles: ["CC", "CT", "TT"], weights: [0.70, 0.25, 0.05] },
  // Hair color & MC1R SNPs (Walsh et al. 2013)
  { marker: "rs312262906", alleles: ["CC", "CA", "AA"], weights: [0.97, 0.025, 0.005] },
  { marker: "rs11547464",  alleles: ["GG", "GA", "AA"], weights: [0.96, 0.035, 0.005] },
  { marker: "rs885479",    alleles: ["CC", "CT", "TT"], weights: [0.85, 0.13, 0.02] },
  { marker: "rs1805008",   alleles: ["CC", "CT", "TT"], weights: [0.88, 0.10, 0.02] },
  { marker: "rs1805005",   alleles: ["GG", "GT", "TT"], weights: [0.85, 0.13, 0.02] },
  { marker: "rs1805006",   alleles: ["GG", "GA", "AA"], weights: [0.97, 0.025, 0.005] },
  { marker: "rs1805007",   alleles: ["CC", "CT", "TT"], weights: [0.88, 0.10, 0.02] },
  { marker: "rs1805009",   alleles: ["GG", "GC", "CC"], weights: [0.95, 0.045, 0.005] },
  { marker: "rs201326893", alleles: ["CC", "CA", "AA"], weights: [0.98, 0.018, 0.002] },
  { marker: "rs2228479",   alleles: ["GG", "GA", "AA"], weights: [0.82, 0.16, 0.02] },
  { marker: "rs1110400",   alleles: ["TT", "TC", "CC"], weights: [0.96, 0.035, 0.005] },
  { marker: "rs28777",     alleles: ["AA", "AC", "CC"], weights: [0.35, 0.40, 0.25] },
  { marker: "rs12821256",  alleles: ["AA", "AG", "GG"], weights: [0.75, 0.21, 0.04] },
  { marker: "rs4959270",   alleles: ["CC", "CA", "AA"], weights: [0.40, 0.42, 0.18] },
  { marker: "rs1042602",   alleles: ["GG", "GT", "TT"], weights: [0.55, 0.35, 0.10] },
  { marker: "rs2402130",   alleles: ["AA", "AG", "GG"], weights: [0.45, 0.40, 0.15] },
  { marker: "rs2378249",   alleles: ["TT", "TC", "CC"], weights: [0.72, 0.24, 0.04] },
  { marker: "rs683",       alleles: ["TT", "TG", "GG"], weights: [0.40, 0.40, 0.20] },
];

export const TRAIT_OPTIONS = {
  hairColor: ["Black", "Brown", "Blonde", "Red", "White"],
  eyeColor: ["Brown", "Blue", "Green", "Hazel"],
  // faceShape: ["Oval", "Round", "Square", "Heart"],  // commented out — not used
  cheekbone: ["Low", "Medium", "High"],
  skinTone: ["Fair", "Medium", "Olive", "Brown", "Dark"],
};

export async function generateSyntheticProfile() {
  try {
    const profile = await generateWithGemini();
    if (profile?.snpMarkers && profile?.traits) {
      return profile;
    }

    throw new Error("Gemini returned an incomplete profile.");
  } catch (error) {
    console.error(`Gemini API failed or was rate limited, falling back to random: ${error.message}`);
    return generateFallbackProfile();
  }
}

export function normalizeTraits(traits = {}) {
  const aliases = {
    eye_color: "eyeColor",
    hair_color: "hairColor",
    skin_tone: "skinTone",
    gender: "sex",
    cheekbone: "cheekboneStructure",
    cheekboneShape: "cheekboneStructure",
    noseShape: "noseStructure",
    lipShape: "lipStructure",
  };

  return Object.entries(traits).reduce((normalized, [key, value]) => {
    if (value === undefined || value === null || value === "") {
      return normalized;
    }

    const normalizedKey = aliases[key] || key;
    normalized[normalizedKey] = String(value).trim().toLowerCase();
    return normalized;
  }, {});
}

async function generateWithGemini() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const prompt = `
Generate a JSON object representing a synthetic forensic DNA profile.
It should include:
1. "snpMarkers": An array of 4 objects with "marker" (e.g. rs12913832) and "allele" (e.g. AG).
2. "traits": An object containing predicted "hairColor" (Black, Brown, Blonde, Red), "eyeColor" (Brown, Blue, Green, Hazel), "cheekbone" (Low, Medium, High), and "skinTone" (Fair, Medium, Olive, Brown, Dark).
Return ONLY valid JSON.
`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        response_mime_type: "application/json",
      },
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`Gemini request failed with status ${response.status}`);
  }

  const payload = await response.json();
  let text = payload.candidates?.[0]?.content?.parts?.[0]?.text || "";
  text = text.trim();

  if (text.startsWith("```json")) {
    text = text.slice(7);
  }
  if (text.endsWith("```")) {
    text = text.slice(0, -3);
  }

  return JSON.parse(text);
}

function generateFallbackProfile() {
  const sex = choice(["male", "female"]);
  const amelAllele = sex === "male" ? "XY" : "XX";

  return {
    snpMarkers: [
      { marker: "AMEL (Sex)", allele: amelAllele },
      ...SNP_MARKERS.map(({ marker, alleles, weights }) => ({
        marker,
        allele: weightedChoice(alleles, weights),
      })),
    ],
    traits: {
      sex,
      amelogenin: amelAllele,
      hairColor: choice(TRAIT_OPTIONS.hairColor),
      eyeColor: choice(TRAIT_OPTIONS.eyeColor),
      // faceShape: choice(TRAIT_OPTIONS.faceShape),  // commented out — not used
      cheekbone: choice(TRAIT_OPTIONS.cheekbone),
      skinTone: choice(TRAIT_OPTIONS.skinTone),
    },
  };
}

function choice(values) {
  return values[Math.floor(Math.random() * values.length)];
}

function weightedChoice(values, weights) {
  if (!weights || weights.length !== values.length) {
    return choice(values);
  }
  const total = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < values.length; i++) {
    r -= weights[i];
    if (r <= 0) return values[i];
  }
  return values[values.length - 1];
}
