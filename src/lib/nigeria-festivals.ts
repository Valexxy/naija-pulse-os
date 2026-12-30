export interface StateFestivalItem {
  name: string;
  location: string;
  season: string;
  kind: "Festival" | "Rural Gathering" | "UNESCO Heritage" | "Royal / Palace";
  summary: string;
}

export const NIGERIA_FESTIVALS_BY_STATE: Record<string, StateFestivalItem[]> = {
  Abia: [
    { name: "Ikeji Festival", location: "Arondizuogu / Arochukwu", season: "March – April", kind: "Festival", summary: "Four-day pan-Igbo harvest & masquerade festival featuring traditional music and community homecomings." },
    { name: "Iri Ji (New Yam) & Age-Grade Town Hall", location: "Umuahia / Ohafia / Bende", season: "August – September", kind: "Rural Gathering", summary: "Community thanksgiving for the new harvest alongside annual age-grade development assemblies." },
  ],
  Adamawa: [
    { name: "Yawal Cultural Festival", location: "Sukur (Madagali)", season: "Dry Season", kind: "UNESCO Heritage", summary: "Held at Nigeria's first UNESCO World Heritage Site (Sukur Cultural Landscape) celebrating mountain kingdom heritage." },
    { name: "Kwete Cultural & Wrestling Festival", location: "Lamurde (Bwatiye)", season: "Dry Season", kind: "Rural Gathering", summary: "Traditional Bwatiye martial arts, wrestling, and riverine community gathering." },
  ],
  "Akwa Ibom": [
    { name: "Annang Festival of Arts & Culture (AFAC)", location: "Ikot Ekpene / Abak", season: "December", kind: "Festival", summary: "Showcases Annang language, masquerades, raffia craft, and ancestral heritage." },
    { name: "Ekpo Masquerade & Village Square Assembly", location: "Uyo / Eket / Oron", season: "Aug – Dec", kind: "Rural Gathering", summary: "Traditional community governance, moral order, and harvest celebrations across Ibibio & Oron towns." },
  ],
  Anambra: [
    { name: "Ofala Festival", location: "Onitsha / Nnewi / Aguleri", season: "October – December", kind: "Royal / Palace", summary: "Historic royal gathering where the Obi communes with subjects, red-cap chiefs, and diaspora indigenes." },
    { name: "Afiaolu (New Yam) & Ito Ogbo", location: "Nnewi / Ogbaru / Awka", season: "August – November", kind: "Rural Gathering", summary: "New yam thanksgiving, age-grade milestones honoring elders (age 80–90+), and riverine market gatherings." },
  ],
  Bauchi: [
    { name: "Bauchi Emirate Durbar", location: "Bauchi Emir's Palace", season: "Eid al-Fitr & Eid al-Adha", kind: "Royal / Palace", summary: "Grand northern horsemanship, royal regalia parade, and community homage." },
    { name: "Lemb Zaar Cultural Festival", location: "Tafawa Balewa / Bogoro", season: "Dry Season", kind: "Rural Gathering", summary: "Annual Sayawa peace, unity, and agricultural thanksgiving festival." },
  ],
  Bayelsa: [
    { name: "Amassoma Seigbin & Boat Regatta", location: "Amassoma / Yenagoa / Nembe", season: "Dry Season", kind: "Festival", summary: "Ijaw riverine boat regattas, aquatic displays, and community thanksgiving." },
  ],
  Benue: [
    { name: "Igede Agba (New Yam) Festival", location: "Oju / Obi", season: "September", kind: "Rural Gathering", summary: "Major Benue harvest gathering uniting rural farming communities and diaspora families." },
    { name: "Akata Fishing & Cultural Festival", location: "Katsina-Ala", season: "Dry Season", kind: "Festival", summary: "Riverine fishing competition, canoe races, and Tiv/Idoma cultural arts." },
  ],
  Borno: [
    { name: "Shehu's Palace Durbar & Kanuri Festival", location: "Maiduguri", season: "Eid & Annual", kind: "Royal / Palace", summary: "Historic Kanem-Bornu royal cavalry parade uniting Kanuri communities across the Lake Chad basin." },
  ],
  "Cross River": [
    { name: "Calabar Carnival", location: "Calabar", season: "December", kind: "Festival", summary: "Month-long street carnival blending Efik folklore, contemporary music, and cultural parades." },
    { name: "Leboku New Yam Festival", location: "Ugep (Yakurr)", season: "August", kind: "Rural Gathering", summary: "Yakurr people's harvest celebration honoring women, farmers, and communal peace." },
  ],
  Delta: [
    { name: "Okere Juju / Igue & Ogwashi-Ukwu Festivals", location: "Warri / Asaba / Ogwashi-Ukwu", season: "Aug – Dec", kind: "Festival", summary: "Urhobo, Itsekiri, Ijaw, and Anioma masquerade, boat regatta, and palace gatherings." },
  ],
  Ebonyi: [
    { name: "Oho / New Yam & Okposi Salt Lake Gathering", location: "Abakaliki / Afikpo / Okposi", season: "August – October", kind: "Rural Gathering", summary: "Harvest thanksgiving, age-grade road/market projects, and traditional wrestling." },
  ],
  Edo: [
    { name: "Igue Festival", location: "Benin City (Oba's Palace)", season: "December", kind: "Royal / Palace", summary: "Sacred year-end blessing of the Oba of Benin, royal dances, and cleansing rites for the kingdom." },
  ],
  Ekiti: [
    { name: "Iromo & Udiroko Festival", location: "Ado-Ekiti / Igede-Ekiti", season: "August – October", kind: "Royal / Palace", summary: "Annual Ekiti royal assembly, civic town-hall accountability, and cultural music." },
  ],
  Enugu: [
    { name: "Mmanwu & Omabe Masquerade Festival", location: "Enugu / Nsukka", season: "November – December", kind: "Festival", summary: "Spectacular gathering of indigenous masquerades, wood-carved masks, and ancestral folklore." },
  ],
  "FCT Abuja": [
    { name: "Abuja National Carnival & Gbagyi Cultural Day", location: "Abuja / Bwari / Kuje", season: "November – December", kind: "Festival", summary: "National cultural showcase alongside indigenous Gbagyi harvest and village square assemblies." },
  ],
  Gombe: [
    { name: "Sharo & Tangale Cultural Festival", location: "Billiri / Kaltungo / Gombe", season: "Dry Season", kind: "Rural Gathering", summary: "Fulani Sharo endurance traditions and Tangale/Waja harvest gatherings." },
  ],
  Imo: [
    { name: "Iri Ji Mbaise & Ikeji", location: "Mbaise / Orlu / Okigwe", season: "August", kind: "Rural Gathering", summary: "Famous pan-Mbaise New Yam festival, town union meetings, and cultural dances." },
  ],
  Jigawa: [
    { name: "Hadejia & Dutse Durbar", location: "Dutse / Hadejia / Gumel", season: "Eid Holidays", kind: "Royal / Palace", summary: "Emirate horsemanship parades and rural wetland fishing/farming gatherings." },
  ],
  Kaduna: [
    { name: "Afan National Festival", location: "Kagoro (Kaura LGA)", season: "January 1", kind: "Festival", summary: "Historic New Year cultural unity gathering of Southern Kaduna communities." },
    { name: "Zazzau Emirate Durbar", location: "Zaria", season: "Eid Holidays", kind: "Royal / Palace", summary: "Centuries-old royal cavalry parade at the Emir of Zazzau's palace." },
  ],
  Kano: [
    { name: "Kano Durbar (Hawan Sallah)", location: "Kano Emir's Palace (Kofar Kudu)", season: "Eid al-Fitr & Eid al-Adha", kind: "UNESCO Heritage", summary: "World-renowned 500-year-old royal horsemanship procession and Hausa-Fulani cultural pageant." },
  ],
  Katsina: [
    { name: "Katsina & Daura Durbar", location: "Katsina / Daura", season: "Eid Holidays", kind: "Royal / Palace", summary: "Royal palace durbar celebrating the ancient Hausa Bakwai heritage." },
  ],
  Kebbi: [
    { name: "Argungu International Fishing Festival", location: "Argungu (Matan Fada River)", season: "February – March", kind: "UNESCO Heritage", summary: "UNESCO-recognized festival featuring thousands of bare-handed fishermen, canoe races, and Kabanci displays." },
  ],
  Kogi: [
    { name: "Italo Igala & Ovia Osese", location: "Anyigba / Idah / Ogori", season: "Easter / Dry Season", kind: "Rural Gathering", summary: "Igala kingdom unity assembly and Ogori maiden cultural celebration." },
  ],
  Kwara: [
    { name: "Ilorin Emirate Durbar & Pategi Regatta", location: "Ilorin / Pategi (River Niger)", season: "Eid / Dry Season", kind: "Royal / Palace", summary: "Unique blend of Yoruba-Fulani-Nupe horsemanship and Niger River canoe regatta." },
  ],
  Lagos: [
    { name: "Eyo Festival (Adamu Orisha)", location: "Lagos Island (Isale Eko)", season: "Scheduled Royal Rites", kind: "Festival", summary: "Iconic white-robed masquerade procession honoring Lagos heritage and royal lineage." },
    { name: "Badagry Heritage & Epe Kayo-Kayo", location: "Badagry / Epe", season: "Dry Season", kind: "Rural Gathering", summary: "Coastal heritage festivals, boat parades, and community town-hall reunions." },
  ],
  Nasarawa: [
    { name: "Nzem Berom / Eggon & Keffi Durbar", location: "Lafia / Keffi / Akwanga", season: "Dry Season", kind: "Rural Gathering", summary: "Harvest thanksgiving dances, royal durbars, and rural community forums." },
  ],
  Niger: [
    { name: "Bida Durbar & Gani Festival", location: "Bida / Kontagora / Suleja", season: "Eid / Rabi al-Awwal", kind: "Royal / Palace", summary: "Nupe glass/brass craft showcases and royal horsemanship." },
  ],
  Ogun: [
    { name: "Ojude Oba Festival", location: "Ijebu-Ode (Awujale's Palace)", season: "3rd Day after Eid al-Adha", kind: "Festival", summary: "Spectacular parade of Ijebu age-grades (Regberegbe) in colorful attire paying homage to the Awujale." },
    { name: "Lisabi Festival", location: "Abeokuta", season: "Dry Season", kind: "Royal / Palace", summary: "Egba celebration of heroism, civic unity, and Olumo Rock heritage." },
  ],
  Ondo: [
    { name: "Mare Mountain Climbing & Owo Igogo", location: "Idanre Hills / Owo / Ondo", season: "Sept – Dec", kind: "Festival", summary: "Idanre Hills mountain festival and Owo royal Igogo heritage celebration." },
  ],
  Osun: [
    { name: "Osun-Osogbo Sacred Grove Festival", location: "Osogbo", season: "August", kind: "UNESCO Heritage", summary: "UNESCO World Heritage two-week riverine festival drawing pilgrims and cultural tourists worldwide." },
    { name: "Olojo Festival", location: "Ile-Ife (Ooni's Palace)", season: "October", kind: "Royal / Palace", summary: "Ancient Yoruba celebration at Ile-Ife featuring the Ooni wearing the sacred Aare crown." },
  ],
  Oyo: [
    { name: "Egungun & World Sango Festival", location: "Oyo / Ibadan", season: "June – August", kind: "UNESCO Heritage", summary: "Ancestral masquerade displays and UNESCO-listed Sango heritage at Oyo." },
  ],
  Plateau: [
    { name: "Nzem Berom & Pus Dung", location: "Jos / Pankshin / Shendam", season: "March – May", kind: "Rural Gathering", summary: "Pre-planting agricultural blessings, Ngas Pus Dung unity, and highland cultural dances." },
  ],
  Rivers: [
    { name: "Nwaotam & Carniriv / Boat Regatta", location: "Opobo / Bonny / Port Harcourt", season: "December", kind: "Festival", summary: "Ibani-Opobo masquerade roof-top acrobatics, canoe regattas, and coastal carnival." },
  ],
  Sokoto: [
    { name: "Sokoto Caliphate Durbar", location: "Sokoto (Sultan's Palace)", season: "Eid Holidays", kind: "Royal / Palace", summary: "Majestic royal procession hosted by the Sultan of Sokoto celebrating Caliphate heritage." },
  ],
  Taraba: [
    { name: "Nwonyo Fishing & Mba Boli Festival", location: "Ibi (Benue River) / Mambilla", season: "April – May", kind: "Festival", summary: "Benue River fishing contest, canoe races, and Mambilla highland maize-harvest thanksgiving." },
  ],
  Yobe: [
    { name: "Bade Fishing & Machina (MACUF)", location: "Karasuwa / Machina / Damaturu", season: "Dry Season", kind: "Rural Gathering", summary: "Ancient river fishing heritage and Kanuri/Bade monarchical cultural parades." },
  ],
  Zamfara: [
    { name: "Gusau & Anka Emirate Cultural Durbar", location: "Gusau / Anka", season: "Eid Holidays", kind: "Royal / Palace", summary: "Northern agricultural heritage, traditional wrestling (Kokawa), and horsemanship." },
  ],
};

export function getFestivalsForState(rawState: string): StateFestivalItem[] {
  const clean = (rawState || "").replace(/\s+state$/i, "").trim().toLowerCase();
  if (clean === "abuja" || clean === "fct" || clean === "fct abuja") {
    return NIGERIA_FESTIVALS_BY_STATE["FCT Abuja"] || [];
  }
  for (const [k, v] of Object.entries(NIGERIA_FESTIVALS_BY_STATE)) {
    if (k.toLowerCase() === clean) return v;
  }
  return NIGERIA_FESTIVALS_BY_STATE.Lagos || [];
}
