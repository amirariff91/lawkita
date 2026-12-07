// Malaysian States and Major Cities

export interface StateDefinition {
  name: string;
  slug: string;
  code: string;
  cities: CityDefinition[];
}

export interface CityDefinition {
  name: string;
  slug: string;
  /** Additional stored DB city names that belong to this canonical city hub (e.g. "Kuala Lumpur" -> "city-centre"). */
  aliases?: readonly string[];
}

export const MALAYSIAN_STATES: StateDefinition[] = [
  {
    name: "Kuala Lumpur",
    slug: "kuala-lumpur",
    code: "KL",
    cities: [
      {
        name: "Kuala Lumpur City Centre",
        slug: "city-centre",
        aliases: ["Kuala Lumpur", "KL", "KLCC", "KL City"],
      },
      { name: "Bangsar", slug: "bangsar" },
      { name: "Mont Kiara", slug: "mont-kiara" },
      { name: "Bukit Bintang", slug: "bukit-bintang" },
      { name: "Cheras", slug: "cheras" },
      { name: "Kepong", slug: "kepong" },
      { name: "Wangsa Maju", slug: "wangsa-maju" },
      { name: "Sentul", slug: "sentul" },
      { name: "Titiwangsa", slug: "titiwangsa" },
      { name: "Setapak", slug: "setapak" },
      { name: "Damansara Heights", slug: "damansara-heights" },
    ],
  },
  {
    name: "Selangor",
    slug: "selangor",
    code: "SLG",
    cities: [
      { name: "Petaling Jaya", slug: "petaling-jaya" },
      { name: "Shah Alam", slug: "shah-alam" },
      { name: "Subang Jaya", slug: "subang-jaya" },
      { name: "Klang", slug: "klang" },
      { name: "Kajang", slug: "kajang" },
      { name: "Ampang", slug: "ampang" },
      { name: "Puchong", slug: "puchong" },
      { name: "Cyberjaya", slug: "cyberjaya" },
      { name: "Rawang", slug: "rawang" },
      { name: "Serdang", slug: "serdang" },
      { name: "Sepang", slug: "sepang" },
      { name: "Bangi", slug: "bangi" },
      { name: "Batu Caves", slug: "batu-caves" },
      { name: "Seri Kembangan", slug: "seri-kembangan" },
      { name: "Cheras", slug: "cheras" },
      { name: "Sungai Buloh", slug: "sungai-buloh" },
      { name: "Semenyih", slug: "semenyih" },
      { name: "Banting", slug: "banting" },
      { name: "Kuala Selangor", slug: "kuala-selangor" },
      { name: "Telok Panglima Garang", slug: "telok-panglima-garang" },
      { name: "Kelana Jaya", slug: "kelana-jaya" },
      { name: "Sungai Besar", slug: "sungai-besar" },
      { name: "Puncak Alam", slug: "puncak-alam" },
      { name: "Gombak", slug: "gombak" },
    ],
  },
  {
    name: "Penang",
    slug: "penang",
    code: "PNG",
    cities: [
      { name: "George Town", slug: "george-town", aliases: ["Georgetown"] },
      { name: "Butterworth", slug: "butterworth" },
      { name: "Bayan Lepas", slug: "bayan-lepas" },
      { name: "Bukit Mertajam", slug: "bukit-mertajam" },
      { name: "Jelutong", slug: "jelutong" },
      { name: "Tanjung Bungah", slug: "tanjung-bungah" },
      { name: "Prai", slug: "prai" },
      { name: "Kepala Batas", slug: "kepala-batas" },
      { name: "Gelugor", slug: "gelugor" },
      { name: "Simpang Ampat", slug: "simpang-ampat" },
      { name: "Seberang Jaya", slug: "seberang-jaya" },
      { name: "Bayan Baru", slug: "bayan-baru" },
      { name: "Nibong Tebal", slug: "nibong-tebal" },
    ],
  },
  {
    name: "Johor",
    slug: "johor",
    code: "JHR",
    cities: [
      { name: "Johor Bahru", slug: "johor-bahru" },
      { name: "Iskandar Puteri", slug: "iskandar-puteri" },
      { name: "Batu Pahat", slug: "batu-pahat" },
      { name: "Muar", slug: "muar" },
      { name: "Kluang", slug: "kluang" },
      { name: "Pontian", slug: "pontian" },
      { name: "Segamat", slug: "segamat" },
      { name: "Kulai", slug: "kulai" },
      { name: "Skudai", slug: "skudai" },
      { name: "Masai", slug: "masai" },
      { name: "Kota Tinggi", slug: "kota-tinggi" },
      { name: "Ulu Tiram", slug: "ulu-tiram" },
      { name: "Pasir Gudang", slug: "pasir-gudang" },
    ],
  },
  {
    name: "Perak",
    slug: "perak",
    code: "PRK",
    cities: [
      { name: "Ipoh", slug: "ipoh" },
      { name: "Taiping", slug: "taiping" },
      { name: "Teluk Intan", slug: "teluk-intan" },
      { name: "Sitiawan", slug: "sitiawan" },
      { name: "Kampar", slug: "kampar" },
      { name: "Lumut", slug: "lumut" },
      { name: "Seri Manjung", slug: "seri-manjung" },
      { name: "Parit Buntar", slug: "parit-buntar" },
      { name: "Tanjung Malim", slug: "tanjung-malim" },
      { name: "Kuala Kangsar", slug: "kuala-kangsar" },
      { name: "Kamunting", slug: "kamunting" },
    ],
  },
  {
    name: "Negeri Sembilan",
    slug: "negeri-sembilan",
    code: "NS",
    cities: [
      { name: "Seremban", slug: "seremban" },
      { name: "Port Dickson", slug: "port-dickson" },
      { name: "Nilai", slug: "nilai" },
      { name: "Rembau", slug: "rembau" },
      { name: "Tampin", slug: "tampin" },
      { name: "Bahau", slug: "bahau" },
    ],
  },
  {
    name: "Melaka",
    slug: "melaka",
    code: "MLK",
    cities: [
      { name: "Melaka City", slug: "melaka-city", aliases: ["Melaka", "Bandar Melaka"] },
      { name: "Alor Gajah", slug: "alor-gajah" },
      { name: "Jasin", slug: "jasin" },
      { name: "Ayer Keroh", slug: "ayer-keroh" },
    ],
  },
  {
    name: "Pahang",
    slug: "pahang",
    code: "PHG",
    cities: [
      { name: "Kuantan", slug: "kuantan" },
      { name: "Temerloh", slug: "temerloh" },
      { name: "Bentong", slug: "bentong" },
      { name: "Raub", slug: "raub" },
      { name: "Cameron Highlands", slug: "cameron-highlands" },
      { name: "Jerantut", slug: "jerantut" },
      { name: "Mentakab", slug: "mentakab" },
      { name: "Triang", slug: "triang" },
    ],
  },
  {
    name: "Terengganu",
    slug: "terengganu",
    code: "TRG",
    cities: [
      { name: "Kuala Terengganu", slug: "kuala-terengganu" },
      { name: "Kemaman", slug: "kemaman" },
      { name: "Dungun", slug: "dungun" },
      { name: "Marang", slug: "marang" },
      { name: "Jerteh", slug: "jerteh" },
      { name: "Kuala Nerus", slug: "kuala-nerus" },
    ],
  },
  {
    name: "Kelantan",
    slug: "kelantan",
    code: "KTN",
    cities: [
      { name: "Kota Bharu", slug: "kota-bharu" },
      { name: "Pasir Mas", slug: "pasir-mas" },
      { name: "Tumpat", slug: "tumpat" },
      { name: "Tanah Merah", slug: "tanah-merah" },
      { name: "Machang", slug: "machang" },
      { name: "Pasir Puteh", slug: "pasir-puteh" },
    ],
  },
  {
    name: "Kedah",
    slug: "kedah",
    code: "KDH",
    cities: [
      { name: "Alor Setar", slug: "alor-setar" },
      { name: "Sungai Petani", slug: "sungai-petani" },
      { name: "Kulim", slug: "kulim" },
      { name: "Langkawi", slug: "langkawi" },
      { name: "Jitra", slug: "jitra" },
    ],
  },
  {
    name: "Perlis",
    slug: "perlis",
    code: "PLS",
    cities: [
      { name: "Kangar", slug: "kangar" },
      { name: "Arau", slug: "arau" },
      { name: "Padang Besar", slug: "padang-besar" },
    ],
  },
  {
    name: "Sabah",
    slug: "sabah",
    code: "SBH",
    cities: [
      { name: "Kota Kinabalu", slug: "kota-kinabalu" },
      { name: "Sandakan", slug: "sandakan" },
      { name: "Tawau", slug: "tawau" },
      { name: "Lahad Datu", slug: "lahad-datu" },
      { name: "Keningau", slug: "keningau" },
      { name: "Penampang", slug: "penampang" },
    ],
  },
  {
    name: "Sarawak",
    slug: "sarawak",
    code: "SWK",
    cities: [
      { name: "Kuching", slug: "kuching" },
      { name: "Miri", slug: "miri" },
      { name: "Sibu", slug: "sibu" },
      { name: "Bintulu", slug: "bintulu" },
      { name: "Samarahan", slug: "samarahan" },
      { name: "Sarikei", slug: "sarikei" },
    ],
  },
  {
    name: "Putrajaya",
    slug: "putrajaya",
    code: "PJY",
    cities: [{ name: "Putrajaya", slug: "putrajaya" }],
  },
  {
    name: "Labuan",
    slug: "labuan",
    code: "LBN",
    cities: [{ name: "Labuan", slug: "labuan" }],
  },
];

// Get all states
export function getAllStates(): StateDefinition[] {
  return MALAYSIAN_STATES;
}

// Get state by slug
export function getStateBySlug(slug: string): StateDefinition | undefined {
  return MALAYSIAN_STATES.find((state) => state.slug === slug);
}

// Get city by slug within a state
export function getCityBySlug(
  stateSlug: string,
  citySlug: string
): CityDefinition | undefined {
  const state = getStateBySlug(stateSlug);
  return state?.cities.find((city) => city.slug === citySlug);
}

// Get all cities (flattened)
export function getAllCities(): (CityDefinition & { stateSlug: string; stateName: string })[] {
  return MALAYSIAN_STATES.flatMap((state) =>
    state.cities.map((city) => ({
      ...city,
      stateSlug: state.slug,
      stateName: state.name,
    }))
  );
}

// Get cities for a state
export function getCitiesForState(stateSlug: string): CityDefinition[] {
  const state = getStateBySlug(stateSlug);
  return state?.cities ?? [];
}

// State options for select
export function getStateOptions(): { label: string; value: string }[] {
  return MALAYSIAN_STATES.map((state) => ({
    label: state.name,
    value: state.slug,
  }));
}

/**
 * All stored DB `city` values that should match a canonical city definition.
 * Fixes Kuala Lumpur ("Kuala Lumpur" vs "Kuala Lumpur City Centre"), Melaka,
 * and George Town without changing any existing URL slug.
 */
export function getCityMatchNames(city: CityDefinition): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const candidate of [city.name, ...(city.aliases ?? [])]) {
    const trimmed = candidate.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

/** Stored DB `city` values for a (stateSlug, citySlug) pair. */
export function getCityQueryNames(stateSlug: string, citySlug: string): string[] {
  const city = getCityBySlug(stateSlug, citySlug);
  return city ? getCityMatchNames(city) : [];
}

/**
 * Resolves a stored DB city name (including aliases like "Kuala Lumpur" under
 * state "kuala-lumpur") back to its canonical CityDefinition.
 */
export function resolveCanonicalCity(
  stateSlugOrName: string,
  rawCityName: string | null | undefined
): CityDefinition | undefined {
  if (!rawCityName) return undefined;
  const needle = rawCityName.trim().toLowerCase();
  if (!needle) return undefined;
  const state =
    getStateBySlug(stateSlugOrName) ??
    MALAYSIAN_STATES.find((s) => s.name.toLowerCase() === stateSlugOrName.trim().toLowerCase());
  if (!state) return undefined;
  return state.cities.find(
    (city) =>
      city.name.toLowerCase() === needle ||
      city.slug === needle ||
      (city.aliases?.some((alias) => alias.toLowerCase() === needle) ?? false)
  );
}
