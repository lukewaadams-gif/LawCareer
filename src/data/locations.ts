// Residential markets. Prices are for the preferred property type: detached single-family, 3–4 bedrooms,
// ~1,800–2,500 sq ft — NOT the overall city median. Values in 2026 dollars.

export interface Location {
  id: string;
  name: string;
  group: 'required' | 'additional';
  price: number; // typical price for the target home
  priceLow: number;
  priceHigh: number;
  rent2br: number; // monthly market rent, 2-bedroom
  rentHouse: number; // monthly rent, 3-bedroom house (family stage)
  propTax: number; // effective rate on purchase price (Prop 13 base + local assessments)
  insurance: number; // annual homeowners insurance as share of price
  appreciation: number; // long-run real appreciation assumption
  commute: { sf: number; peninsula: number; sv: number; oak: number }; // typical one-way minutes (drive/transit blend, peak)
  bay: boolean;
  colIndex: number; // non-housing cost of living relative to Peninsula (1.0)
  source: string;
  note?: string;
  municipalities?: { id: string; name: string; price: number }[];
}

export const LOCATIONS: Location[] = [
  {
    id: 'pacifica', name: 'Pacifica', group: 'required', price: 1_650_000, priceLow: 1_300_000, priceHigh: 1_900_000, rent2br: 3300, rentHouse: 4600,
    propTax: 0.0118, insurance: 0.0028, appreciation: 0.01, commute: { sf: 30, peninsula: 25, sv: 50, oak: 50 }, bay: true, colIndex: 1.0,
    source: 'zillow-user-2026-12', note: 'Dec 2026 listings: 342 Genevieve Ave 3bd/2,340 sqft $1.799M; map pins $1.2M–$1.9M for comparable homes. Coastal fog belt; Hwy 1/280 commute bottleneck.',
  },
  {
    id: 'belmont', name: 'Belmont', group: 'required', price: 2_600_000, priceLow: 2_100_000, priceHigh: 3_300_000, rent2br: 3500, rentHouse: 5600,
    propTax: 0.0115, insurance: 0.0025, appreciation: 0.012, commute: { sf: 35, peninsula: 10, sv: 30, oak: 40 }, bay: true, colIndex: 1.0, source: 'housing-est',
  },
  {
    id: 'sancarlos', name: 'San Carlos', group: 'required', price: 2_800_000, priceLow: 2_300_000, priceHigh: 3_500_000, rent2br: 3600, rentHouse: 5800,
    propTax: 0.0115, insurance: 0.0025, appreciation: 0.012, commute: { sf: 38, peninsula: 10, sv: 25, oak: 40 }, bay: true, colIndex: 1.0, source: 'housing-est',
    note: 'Hometown; proximity to family may increase effective childcare assistance.',
  },
  {
    id: 'sanmateo', name: 'San Mateo', group: 'required', price: 2_250_000, priceLow: 1_800_000, priceHigh: 3_000_000, rent2br: 3400, rentHouse: 5200,
    propTax: 0.0116, insurance: 0.0025, appreciation: 0.011, commute: { sf: 30, peninsula: 10, sv: 35, oak: 35 }, bay: true, colIndex: 1.0, source: 'housing-est',
  },
  {
    id: 'sf', name: 'San Francisco', group: 'required', price: 2_200_000, priceLow: 1_500_000, priceHigh: 3_500_000, rent2br: 4000, rentHouse: 5800,
    propTax: 0.0118, insurance: 0.0028, appreciation: 0.008, commute: { sf: 20, peninsula: 35, sv: 60, oak: 30 }, bay: true, colIndex: 1.05,
    source: 'zillow-user-2026-12', note: 'Screenshot: 442 listings $1.1M–$4M; many 3bd ~1,750–2,050 sqft are condos at $1.6–1.7M. Detached homes of target size typically $1.8M–$3M+ (estimate).',
  },
  {
    id: 'fremont', name: 'Fremont', group: 'required', price: 1_850_000, priceLow: 1_500_000, priceHigh: 2_400_000, rent2br: 3100, rentHouse: 4500,
    propTax: 0.0125, insurance: 0.0024, appreciation: 0.011, commute: { sf: 55, peninsula: 40, sv: 30, oak: 35 }, bay: true, colIndex: 0.97, source: 'housing-est',
  },
  {
    id: 'marin', name: 'Marin County', group: 'required', price: 1_850_000, priceLow: 1_400_000, priceHigh: 3_200_000, rent2br: 3500, rentHouse: 5200,
    propTax: 0.0115, insurance: 0.0035, appreciation: 0.01, commute: { sf: 40, peninsula: 60, sv: 85, oak: 45 }, bay: true, colIndex: 1.02, source: 'housing-est',
    note: 'Representative market; choose a municipality. Wildfire exposure raises insurance costs.',
    municipalities: [
      { id: 'novato', name: 'Novato', price: 1_450_000 }, { id: 'sanrafael', name: 'San Rafael', price: 1_750_000 },
      { id: 'larkspur', name: 'Larkspur / Corte Madera', price: 2_500_000 }, { id: 'millvalley', name: 'Mill Valley', price: 2_900_000 },
    ],
  },
  {
    id: 'sandiego', name: 'San Diego', group: 'required', price: 1_350_000, priceLow: 1_050_000, priceHigh: 1_900_000, rent2br: 3100, rentHouse: 4300,
    propTax: 0.0112, insurance: 0.0025, appreciation: 0.011, commute: { sf: 999, peninsula: 999, sv: 999, oak: 999 }, bay: false, colIndex: 0.95, source: 'housing-est',
    note: 'Requires both careers to relocate to San Diego (Bay Area anchored strategy flags this).',
  },
  {
    id: 'sv', name: 'Silicon Valley (San Jose / Sunnyvale)', group: 'additional', price: 2_100_000, priceLow: 1_700_000, priceHigh: 3_000_000, rent2br: 3300, rentHouse: 5000,
    propTax: 0.0122, insurance: 0.0024, appreciation: 0.012, commute: { sf: 70, peninsula: 30, sv: 15, oak: 50 }, bay: true, colIndex: 0.98, source: 'housing-est',
  },
  {
    id: 'sac', name: 'Sacramento', group: 'additional', price: 650_000, priceLow: 520_000, priceHigh: 850_000, rent2br: 2100, rentHouse: 2900,
    propTax: 0.0115, insurance: 0.0025, appreciation: 0.01, commute: { sf: 999, peninsula: 999, sv: 999, oak: 999 }, bay: false, colIndex: 0.88, source: 'housing-est',
  },
  {
    id: 'phl', name: 'Philadelphia (city/near suburbs)', group: 'additional', price: 600_000, priceLow: 450_000, priceHigh: 900_000, rent2br: 2100, rentHouse: 2800,
    propTax: 0.014, insurance: 0.0025, appreciation: 0.01, commute: { sf: 999, peninsula: 999, sv: 999, oak: 999 }, bay: false, colIndex: 0.85, source: 'housing-est',
  },
  {
    id: 'nyc', name: 'New York metro (near suburbs)', group: 'additional', price: 1_300_000, priceLow: 900_000, priceHigh: 2_000_000, rent2br: 4200, rentHouse: 5200,
    propTax: 0.022, insurance: 0.0022, appreciation: 0.01, commute: { sf: 999, peninsula: 999, sv: 999, oak: 999 }, bay: false, colIndex: 1.02, source: 'housing-est',
  },
  {
    id: 'dc', name: 'Washington, D.C. metro', group: 'additional', price: 1_050_000, priceLow: 800_000, priceHigh: 1_500_000, rent2br: 2900, rentHouse: 3800,
    propTax: 0.009, insurance: 0.0022, appreciation: 0.01, commute: { sf: 999, peninsula: 999, sv: 999, oak: 999 }, bay: false, colIndex: 0.95, source: 'housing-est',
  },
];

export const LOC_BY_ID: Record<string, Location> = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));

export function locationPrice(l: Location, muni?: string): number {
  if (muni && l.municipalities) return l.municipalities.find((m) => m.id === muni)?.price ?? l.price;
  return l.price;
}
