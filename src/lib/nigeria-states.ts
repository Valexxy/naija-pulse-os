export interface NigeriaStateDef {
  name: string;
  capital: string;
  keywords: string;
  lat: number;
  lng: number;
  towns?: string[];
}

export const NIGERIA_37_STATES: NigeriaStateDef[] = [
  { name: "Abia", capital: "Umuahia", keywords: "Abia OR Umuahia OR Aba", lat: 5.5249, lng: 7.4946, towns: ["Umuahia", "Aba", "Ohafia", "Arochukwu"] },
  { name: "Adamawa", capital: "Yola", keywords: "Adamawa OR Yola", lat: 9.2035, lng: 12.4954 },
  { name: "Akwa Ibom", capital: "Uyo", keywords: "Akwa Ibom OR Uyo", lat: 5.0377, lng: 7.9128, towns: ["Uyo", "Eket", "Ikot Ekpene"] },
  {
    name: "Anambra",
    capital: "Awka",
    keywords: "Anambra OR Awka OR Onitsha OR Nnewi OR Ogbaru OR Obosi",
    lat: 6.2105,
    lng: 7.0723,
    towns: [
      "Onitsha",
      "Onitsha South",
      "Ogbaru",
      "Nkpor",
      "Obosi",
      "Awka",
      "Nnewi",
      "Ekwulobia",
      "Ihiala",
      "Ogidi",
      "Agulu",
    ],
  },
  { name: "Bauchi", capital: "Bauchi", keywords: "Bauchi", lat: 10.3158, lng: 9.8442 },
  { name: "Bayelsa", capital: "Yenagoa", keywords: "Bayelsa OR Yenagoa", lat: 4.9267, lng: 6.2676 },
  { name: "Benue", capital: "Makurdi", keywords: "Benue OR Makurdi", lat: 7.7322, lng: 8.5391 },
  { name: "Borno", capital: "Maiduguri", keywords: "Borno OR Maiduguri", lat: 11.8333, lng: 13.15 },
  { name: "Cross River", capital: "Calabar", keywords: "Cross River OR Calabar", lat: 4.9757, lng: 8.3417 },
  { name: "Delta", capital: "Asaba", keywords: "Delta State OR Asaba OR Warri", lat: 6.1982, lng: 6.7319, towns: ["Asaba", "Warri", "Ughelli", "Sapele"] },
  { name: "Ebonyi", capital: "Abakaliki", keywords: "Ebonyi OR Abakaliki", lat: 6.3249, lng: 8.1137 },
  { name: "Edo", capital: "Benin City", keywords: "Edo State OR Benin City", lat: 6.335, lng: 5.6037, towns: ["Benin City", "Ekpoma", "Auchi"] },
  { name: "Ekiti", capital: "Ado-Ekiti", keywords: "Ekiti OR Ado-Ekiti", lat: 7.6211, lng: 5.2214 },
  { name: "Enugu", capital: "Enugu", keywords: "Enugu OR Nsukka", lat: 6.4584, lng: 7.5464, towns: ["Enugu", "Nsukka", "Awgu", "Oji River"] },
  { name: "FCT Abuja", capital: "Abuja", keywords: "Abuja OR FCT", lat: 9.0765, lng: 7.3986, towns: ["Wuse II", "Maitama", "Garki", "Gwarinpa", "Lugbe", "Kubwa"] },
  { name: "Gombe", capital: "Gombe", keywords: "Gombe", lat: 10.2897, lng: 11.1673 },
  { name: "Imo", capital: "Owerri", keywords: "Imo State OR Owerri", lat: 5.4836, lng: 7.0333, towns: ["Owerri", "Orlu", "Okigwe"] },
  { name: "Jigawa", capital: "Dutse", keywords: "Jigawa OR Dutse", lat: 11.7562, lng: 9.3389 },
  { name: "Kaduna", capital: "Kaduna", keywords: "Kaduna OR Zaria", lat: 10.5105, lng: 7.4165 },
  { name: "Kano", capital: "Kano", keywords: "Kano", lat: 12.0022, lng: 8.592 },
  { name: "Katsina", capital: "Katsina", keywords: "Katsina", lat: 12.9855, lng: 7.6171 },
  { name: "Kebbi", capital: "Birnin Kebbi", keywords: "Kebbi OR Birnin Kebbi", lat: 12.4539, lng: 4.1975 },
  { name: "Kogi", capital: "Lokoja", keywords: "Kogi OR Lokoja", lat: 7.8023, lng: 6.7333 },
  { name: "Kwara", capital: "Ilorin", keywords: "Kwara OR Ilorin", lat: 8.4799, lng: 4.5418 },
  { name: "Lagos", capital: "Ikeja", keywords: "Lagos OR Ikeja OR Lekki", lat: 6.5244, lng: 3.3792, towns: ["Ikeja", "Yaba", "Lekki", "Victoria Island", "Surulere", "Ikorodu", "Festac", "Ajah"] },
  { name: "Nasarawa", capital: "Lafia", keywords: "Nasarawa OR Lafia", lat: 8.4939, lng: 8.5153 },
  { name: "Niger", capital: "Minna", keywords: "Niger State OR Minna", lat: 9.6139, lng: 6.5569 },
  { name: "Ogun", capital: "Abeokuta", keywords: "Ogun State OR Abeokuta", lat: 7.1475, lng: 3.3619 },
  { name: "Ondo", capital: "Akure", keywords: "Ondo State OR Akure", lat: 7.2571, lng: 5.2058 },
  { name: "Osun", capital: "Osogbo", keywords: "Osun OR Osogbo OR Ife", lat: 7.7827, lng: 4.5418 },
  { name: "Oyo", capital: "Ibadan", keywords: "Oyo State OR Ibadan", lat: 7.3775, lng: 3.947 },
  { name: "Plateau", capital: "Jos", keywords: "Plateau OR Jos", lat: 9.8965, lng: 8.8583 },
  { name: "Rivers", capital: "Port Harcourt", keywords: "Rivers State OR Port Harcourt", lat: 4.8156, lng: 7.0498 },
  { name: "Sokoto", capital: "Sokoto", keywords: "Sokoto", lat: 13.0059, lng: 5.2476 },
  { name: "Taraba", capital: "Jalingo", keywords: "Taraba OR Jalingo", lat: 8.8937, lng: 11.3596 },
  { name: "Yobe", capital: "Damaturu", keywords: "Yobe OR Damaturu", lat: 11.747, lng: 11.9608 },
  { name: "Zamfara", capital: "Gusau", keywords: "Zamfara OR Gusau", lat: 12.1628, lng: 6.6614 },
];

export function stateToSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function findStateBySlug(slug: string): NigeriaStateDef | undefined {
  const normalized = slug.toLowerCase().trim();
  return NIGERIA_37_STATES.find((s) => stateToSlug(s.name) === normalized);
}
