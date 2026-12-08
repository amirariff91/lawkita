/**
 * Factual Malaysian judiciary & Bar governing body reference data for all 16
 * states and federal territories. Used to give every state and city hub page
 * genuine local institutional utility without unverified claims.
 */

export interface StateCourtInfo {
  stateSlug: string;
  stateName: string;
  jurisdiction: "Peninsular Malaysia" | "Sabah" | "Sarawak" | "Federal Territory";
  highCourt: {
    name: string;
    location: string;
    website: string;
  };
  subordinateCourts: string;
  syariahCourt: {
    name: string;
    website?: string;
  };
  barBody: {
    name: string;
    statute: string;
    website: string;
  };
  localNote: string;
}

export const STATE_COURTS: Readonly<Record<string, StateCourtInfo>> = {
  "kuala-lumpur": {
    stateSlug: "kuala-lumpur",
    stateName: "Kuala Lumpur",
    jurisdiction: "Federal Territory",
    highCourt: {
      name: "High Court of Malaya at Kuala Lumpur",
      location: "Kompleks Mahkamah Kuala Lumpur, Jalan Tuanku Abdul Halim, 50506 Kuala Lumpur",
      website: "https://kl.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions Courts and Magistrates' Courts sit within Kompleks Mahkamah Kuala Lumpur (Civil, Commercial, Criminal, Construction, Family, and Intellectual Property divisions).",
    syariahCourt: {
      name: "Mahkamah Syariah Wilayah Persekutuan (MSWP) Kuala Lumpur",
      website: "https://www.mswp.gov.my",
    },
    barBody: {
      name: "Kuala Lumpur Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://klbar.org.my",
    },
    localNote:
      "Kuala Lumpur hosts specialised Commercial (NCC), Construction, Intellectual Property, and Admiralty High Court divisions and accounts for the largest concentration of Malaysian Bar advocates and solicitors.",
  },
  selangor: {
    stateSlug: "selangor",
    stateName: "Selangor",
    jurisdiction: "Peninsular Malaysia",
    highCourt: {
      name: "High Court of Malaya at Shah Alam",
      location: "Bangunan Mahkamah Sultan Salahuddin Abdul Aziz Shah, Persiaran Pegawai, Seksyen 5, 40000 Shah Alam",
      website: "https://selangor.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts operate in Shah Alam, Petaling Jaya, Klang, Kajang, Ampang, Selayang, Sepang, Kuala Selangor, Kuala Kubu Bharu, and Telok Datok.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Selangor (JAKESS)",
      website: "https://www.jakess.gov.my",
    },
    barBody: {
      name: "Selangor Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://www.selangorbar.org",
    },
    localNote:
      "Civil and criminal High Court filings for Selangor are centred at the Shah Alam court complex, while subordinate courts across Petaling Jaya, Klang, Kajang, and Ampang handle local disputes.",
  },
  penang: {
    stateSlug: "penang",
    stateName: "Penang",
    jurisdiction: "Peninsular Malaysia",
    highCourt: {
      name: "High Court of Malaya at Pulau Pinang",
      location: "Lebuh Light, 10200 George Town, Pulau Pinang",
      website: "https://penang.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts operate in George Town (Island) and Butterworth, Bukit Mertajam, Jawi, and Balik Pulau.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Negeri Pulau Pinang (JKSNPP)",
      website: "https://jksnpp.penang.gov.my",
    },
    barBody: {
      name: "Penang Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://www.penangbar.org",
    },
    localNote:
      "Penang's High Court on Lebuh Light in George Town serves both Penang Island and Seberang Perai, with active subordinate court centres in Butterworth and Bukit Mertajam.",
  },
  johor: {
    stateSlug: "johor",
    stateName: "Johor",
    jurisdiction: "Peninsular Malaysia",
    highCourt: {
      name: "High Court of Malaya at Johor Bahru & Muar",
      location: "Menara Cyberport / Kompleks Mahkamah Johor Bahru, Johor Bahru, and Jalan Petrie, Muar",
      website: "https://johor.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts sit across Johor Bahru, Batu Pahat, Muar, Kluang, Segamat, Kota Tinggi, Kulai, Pontian, and Mersing.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Negeri Johor (JKSNJ)",
      website: "https://syariah.johor.gov.my",
    },
    barBody: {
      name: "Johore Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://www.johorebar.org.my",
    },
    localNote:
      "Johor has two High Court registries—Johor Bahru serving southern Johor and Muar serving northern districts—alongside active cross-border commercial and property practice in Iskandar Malaysia.",
  },
  perak: {
    stateSlug: "perak",
    stateName: "Perak",
    jurisdiction: "Peninsular Malaysia",
    highCourt: {
      name: "High Court of Malaya at Ipoh & Taiping",
      location: "Jalan Panglima Bukit Gantang Wahab, 30000 Ipoh, and Jalan Istana Larut, Taiping",
      website: "https://perak.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts operate in Ipoh, Taiping, Teluk Intan, Seri Manjung, Kuala Kangsar, Tapah, Parit Buntar, Batu Gajah, and Kampar.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Negeri Perak (JKSNPk)",
      website: "https://syariah.perak.gov.my",
    },
    barBody: {
      name: "Perak Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://www.perakbar.org",
    },
    localNote:
      "Perak maintains High Court registries in both Ipoh and Taiping, serving civil, criminal, and probate matters across the state.",
  },
  "negeri-sembilan": {
    stateSlug: "negeri-sembilan",
    stateName: "Negeri Sembilan",
    jurisdiction: "Peninsular Malaysia",
    highCourt: {
      name: "High Court of Malaya at Seremban",
      location: "Kompleks Mahkamah Seremban, Persiaran S2 B2, Seremban 2, 70300 Seremban",
      website: "https://ns.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts operate at Kompleks Mahkamah Seremban (Seremban 2), Port Dickson, Kuala Pilah, Tampin, Rembau, Jelebu, and Jempol.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Negeri Sembilan (JKSNS)",
      website: "https://jksns.ns.gov.my",
    },
    barBody: {
      name: "Negeri Sembilan Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://nsbar.org",
    },
    localNote:
      "The Seremban 2 court complex houses the High Court, Sessions Courts, and Magistrates' Courts for Negeri Sembilan.",
  },
  melaka: {
    stateSlug: "melaka",
    stateName: "Melaka",
    jurisdiction: "Peninsular Malaysia",
    highCourt: {
      name: "High Court of Malaya at Melaka",
      location: "Kompleks Mahkamah Melaka, Lebuh Ayer Keroh, 75450 Ayer Keroh, Melaka",
      website: "https://melaka.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts operate at Kompleks Mahkamah Melaka in Ayer Keroh as well as Alor Gajah and Jasin.",
    syariahCourt: {
      name: "Mahkamah Syariah Negeri Melaka (MSNM)",
      website: "https://www.mahsyariahmelaka.gov.my",
    },
    barBody: {
      name: "Malacca Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://www.malaccabar.org",
    },
    localNote:
      "Melaka's High Court and main subordinate courts are centralised at the Ayer Keroh judicial complex.",
  },
  pahang: {
    stateSlug: "pahang",
    stateName: "Pahang",
    jurisdiction: "Peninsular Malaysia",
    highCourt: {
      name: "High Court of Malaya at Kuantan & Temerloh",
      location: "Kompleks Mahkamah Kuantan, Bandar Indera Mahkota, 25200 Kuantan, and Jalan Datuk Bahaman, Temerloh",
      website: "https://pahang.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts serve Kuantan, Temerloh, Raub, Bentong, Pekan, Rompin, Jerantut, Lipis, Maran, Bera, and Cameron Highlands.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Pahang (JKSP)",
      website: "https://jksp.pahang.gov.my",
    },
    barBody: {
      name: "Pahang Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://www.pahangbar.org.my",
    },
    localNote:
      "Pahang's geographically wide jurisdiction is served by High Court registries in Kuantan (east coast) and Temerloh (central Pahang).",
  },
  terengganu: {
    stateSlug: "terengganu",
    stateName: "Terengganu",
    jurisdiction: "Peninsular Malaysia",
    highCourt: {
      name: "High Court of Malaya at Kuala Terengganu",
      location: "Kompleks Mahkamah Kuala Terengganu, Jalan Sultan Mohamad, 21100 Kuala Terengganu",
      website: "https://terengganu.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts operate in Kuala Terengganu, Kemaman, Dungun, Besut, Marang, Hulu Terengganu, and Setiu.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Terengganu (JKSTR)",
      website: "https://syariah.terengganu.gov.my",
    },
    barBody: {
      name: "Terengganu Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://www.terengganubar.org",
    },
    localNote:
      "High Court proceedings in Terengganu sit at Kuala Terengganu, with subordinate courts covering Kemaman, Dungun, and northern districts.",
  },
  kelantan: {
    stateSlug: "kelantan",
    stateName: "Kelantan",
    jurisdiction: "Peninsular Malaysia",
    highCourt: {
      name: "High Court of Malaya at Kota Bharu",
      location: "Kompleks Mahkamah Kota Bharu, Bandar Baru Tunjong, 16010 Kota Bharu",
      website: "https://kelantan.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts operate in Kota Bharu, Pasir Mas, Tanah Merah, Kuala Krai, Machang, Gua Musang, Bachok, Pasir Puteh, and Tumpat.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Negeri Kelantan (JKSNK)",
      website: "https://jksnk.kelantan.gov.my",
    },
    barBody: {
      name: "Kelantan Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://www.kelantanbar.org.my",
    },
    localNote:
      "Civil and criminal High Court matters in Kelantan are heard at the Kota Bharu court complex in Bandar Baru Tunjong.",
  },
  kedah: {
    stateSlug: "kedah",
    stateName: "Kedah",
    jurisdiction: "Peninsular Malaysia",
    highCourt: {
      name: "High Court of Malaya at Alor Setar & Sungai Petani",
      location: "Kompleks Mahkamah Alor Setar, Jalan Suka Menanti, 05150 Alor Setar, and Kompleks Mahkamah Sungai Petani",
      website: "https://kedah.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts sit in Alor Setar, Sungai Petani, Kulim, Langkawi, Jitra, Baling, Sik, and Yan.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Negeri Kedah (JKSNK)",
      website: "https://syariah.kedah.gov.my",
    },
    barBody: {
      name: "Kedah Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://www.kedahbar.org.my",
    },
    localNote:
      "Kedah is served by High Court complexes in Alor Setar and Sungai Petani, with subordinate courts extending to Kulim and Langkawi.",
  },
  perlis: {
    stateSlug: "perlis",
    stateName: "Perlis",
    jurisdiction: "Peninsular Malaysia",
    highCourt: {
      name: "High Court of Malaya at Kangar",
      location: "Kompleks Mahkamah Kangar, Persiaran Wawasan, 01000 Kangar, Perlis",
      website: "https://perlis.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions Courts and Magistrates' Courts for Perlis sit within Kompleks Mahkamah Kangar.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Negeri Perlis (JKSNPs)",
      website: "https://syariah.perlis.gov.my",
    },
    barBody: {
      name: "Perlis Bar Committee",
      statute: "Legal Profession Act 1976",
      website: "https://www.malaysianbar.org.my",
    },
    localNote:
      "All superior and subordinate civil and criminal courts in Perlis are co-located at Kompleks Mahkamah Kangar.",
  },
  sabah: {
    stateSlug: "sabah",
    stateName: "Sabah",
    jurisdiction: "Sabah",
    highCourt: {
      name: "High Court of Sabah and Sarawak at Kota Kinabalu, Sandakan & Tawau",
      location: "Kompleks Mahkamah Kota Kinabalu, Jalan Pantai, 88000 Kota Kinabalu",
      website: "https://sabah.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts operate in Kota Kinabalu, Sandakan, Tawau, Lahad Datu, Keningau, Beaufort, Kudat, and Ranau. Native Courts hear customary law matters.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Negeri Sabah (JKSNS)",
      website: "https://syariah.sabah.gov.my",
    },
    barBody: {
      name: "Sabah Law Society",
      statute: "Advocates Ordinance (Sabah Cap. 2)",
      website: "https://www.sabahlawsociety.org",
    },
    localNote:
      "Sabah maintains a separate legal roll under the Advocates Ordinance (Sabah Cap. 2). Lawyers practising in Sabah courts must be admitted to the High Court of Sabah and Sarawak (Sabah).",
  },
  sarawak: {
    stateSlug: "sarawak",
    stateName: "Sarawak",
    jurisdiction: "Sarawak",
    highCourt: {
      name: "High Court of Sabah and Sarawak at Kuching, Sibu, Miri & Bintulu",
      location: "Kompleks Mahkamah Kuching, Petra Jaya, 93050 Kuching",
      website: "https://sarawak.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts operate in Kuching, Sibu, Miri, Bintulu, Sri Aman, Sarikei, Limbang, and Kapit. Native Courts hear adat and customary matters.",
    syariahCourt: {
      name: "Jabatan Kehakiman Syariah Sarawak (JKSS)",
      website: "https://syariah.sarawak.gov.my",
    },
    barBody: {
      name: "Advocates Association of Sarawak",
      statute: "Advocates Ordinance (Sarawak Cap. 110)",
      website: "https://www.sarawak-advocates.org.my",
    },
    localNote:
      "Sarawak maintains an independent bar under the Advocates Ordinance (Sarawak Cap. 110). Appearance in Sarawak courts requires admission as an Advocate of the High Court in Sabah and Sarawak (Sarawak).",
  },
  putrajaya: {
    stateSlug: "putrajaya",
    stateName: "Putrajaya",
    jurisdiction: "Federal Territory",
    highCourt: {
      name: "Palace of Justice (Federal Court & Court of Appeal of Malaysia)",
      location: "Istana Kehakiman, Presint 3, 62506 Putrajaya",
      website: "https://www.kehakiman.gov.my",
    },
    subordinateCourts:
      "Putrajaya Magistrates' Court sits at Istana Kehakiman; High Court first-instance civil and criminal filings for Federal Territory matters are generally heard in Kuala Lumpur.",
    syariahCourt: {
      name: "Mahkamah Syariah Wilayah Persekutuan (MSWP) Putrajaya",
      website: "https://www.mswp.gov.my",
    },
    barBody: {
      name: "Kuala Lumpur Bar Committee / Malaysian Bar",
      statute: "Legal Profession Act 1976",
      website: "https://www.malaysianbar.org.my",
    },
    localNote:
      "Putrajaya is the seat of Malaysia's apex courts—the Federal Court and the Court of Appeal—located at the Palace of Justice (Istana Kehakiman) in Precinct 3.",
  },
  labuan: {
    stateSlug: "labuan",
    stateName: "Labuan",
    jurisdiction: "Federal Territory",
    highCourt: {
      name: "High Court of Sabah and Sarawak at Labuan",
      location: "Kompleks Mahkamah Labuan, Jalan Tanjung Purun, 87000 Wilayah Persekutuan Labuan",
      website: "https://www.kehakiman.gov.my",
    },
    subordinateCourts:
      "Sessions and Magistrates' Courts for the Federal Territory of Labuan sit at Kompleks Mahkamah Labuan.",
    syariahCourt: {
      name: "Mahkamah Syariah Wilayah Persekutuan (MSWP) Labuan",
      website: "https://www.mswp.gov.my",
    },
    barBody: {
      name: "Sabah Law Society",
      statute: "Advocates Ordinance (Sabah Cap. 2)",
      website: "https://www.sabahlawsociety.org",
    },
    localNote:
      "Labuan falls under the jurisdiction of the High Court of Sabah and Sarawak and also hosts Malaysia's International Business and Financial Centre (Labuan IBFC) regulated by Labuan FSA.",
  },
};

export function getStateCourtInfo(stateSlug: string): StateCourtInfo | undefined {
  return Object.hasOwn(STATE_COURTS, stateSlug) ? STATE_COURTS[stateSlug] : undefined;
}
