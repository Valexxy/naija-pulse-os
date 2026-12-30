export interface NigeriaStateOfficialMeta {
  state: string;
  capital: string;
  governor: string;
  officialUrl: string;
  region: string;
}

export const NIGERIA_STATE_PORTALS: Record<string, NigeriaStateOfficialMeta> = {
  Abia: { state: "Abia", capital: "Umuahia", governor: "Alex Otti", officialUrl: "https://abiastate.gov.ng", region: "South-East" },
  Adamawa: { state: "Adamawa", capital: "Yola", governor: "Ahmadu Umaru Fintiri", officialUrl: "https://adamawastate.gov.ng", region: "North-East" },
  "Akwa Ibom": { state: "Akwa Ibom", capital: "Uyo", governor: "Umo Eno", officialUrl: "https://akwaibomstate.gov.ng", region: "South-South" },
  Anambra: { state: "Anambra", capital: "Awka", governor: "Charles Chukwuma Soludo", officialUrl: "https://anambrastate.gov.ng", region: "South-East" },
  Bauchi: { state: "Bauchi", capital: "Bauchi", governor: "Bala Mohammed", officialUrl: "https://bauchistate.gov.ng", region: "North-East" },
  Bayelsa: { state: "Bayelsa", capital: "Yenagoa", governor: "Douye Diri", officialUrl: "https://bayelsastate.gov.ng", region: "South-South" },
  Benue: { state: "Benue", capital: "Makurdi", governor: "Hyacinth Alia", officialUrl: "https://benuestate.gov.ng", region: "North-Central" },
  Borno: { state: "Borno", capital: "Maiduguri", governor: "Babagana Umara Zulum", officialUrl: "https://bornostate.gov.ng", region: "North-East" },
  "Cross River": { state: "Cross River", capital: "Calabar", governor: "Bassey Otu", officialUrl: "https://crossriverstate.gov.ng", region: "South-South" },
  Delta: { state: "Delta", capital: "Asaba", governor: "Sheriff Oborevwori", officialUrl: "https://deltastate.gov.ng", region: "South-South" },
  Ebonyi: { state: "Ebonyi", capital: "Abakaliki", governor: "Francis Nwifuru", officialUrl: "https://ebonyistate.gov.ng", region: "South-East" },
  Edo: { state: "Edo", capital: "Benin City", governor: "Monday Okpebholo", officialUrl: "https://edostate.gov.ng", region: "South-South" },
  Ekiti: { state: "Ekiti", capital: "Ado-Ekiti", governor: "Biodun Oyebanji", officialUrl: "https://ekitistate.gov.ng", region: "South-West" },
  Enugu: { state: "Enugu", capital: "Enugu", governor: "Peter Mbah", officialUrl: "https://enugustate.gov.ng", region: "South-East" },
  "FCT Abuja": { state: "FCT Abuja", capital: "Abuja", governor: "Nyesom Wike (FCT Minister)", officialUrl: "https://fcda.gov.ng", region: "North-Central" },
  Gombe: { state: "Gombe", capital: "Gombe", governor: "Muhammad Inuwa Yahaya", officialUrl: "https://gombestate.gov.ng", region: "North-East" },
  Imo: { state: "Imo", capital: "Owerri", governor: "Hope Uzodimma", officialUrl: "https://imostate.gov.ng", region: "South-East" },
  Jigawa: { state: "Jigawa", capital: "Dutse", governor: "Umar Namadi", officialUrl: "https://jigawastate.gov.ng", region: "North-West" },
  Kaduna: { state: "Kaduna", capital: "Kaduna", governor: "Uba Sani", officialUrl: "https://kdsg.gov.ng", region: "North-West" },
  Kano: { state: "Kano", capital: "Kano", governor: "Abba Kabir Yusuf", officialUrl: "https://kanostate.gov.ng", region: "North-West" },
  Katsina: { state: "Katsina", capital: "Katsina", governor: "Dikko Umaru Radda", officialUrl: "https://katsinastate.gov.ng", region: "North-West" },
  Kebbi: { state: "Kebbi", capital: "Birnin Kebbi", governor: "Nasir Idris", officialUrl: "https://kebbistate.gov.ng", region: "North-West" },
  Kogi: { state: "Kogi", capital: "Lokoja", governor: "Ahmed Usman Ododo", officialUrl: "https://kogistate.gov.ng", region: "North-Central" },
  Kwara: { state: "Kwara", capital: "Ilorin", governor: "AbdulRahman AbdulRazaq", officialUrl: "https://kwarastate.gov.ng", region: "North-Central" },
  Lagos: { state: "Lagos", capital: "Ikeja", governor: "Babajide Sanwo-Olu", officialUrl: "https://lagosstate.gov.ng", region: "South-West" },
  Nasarawa: { state: "Nasarawa", capital: "Lafia", governor: "Abdullahi Sule", officialUrl: "https://nasarawastate.gov.ng", region: "North-Central" },
  Niger: { state: "Niger", capital: "Minna", governor: "Mohammed Umar Bago", officialUrl: "https://nigerstate.gov.ng", region: "North-Central" },
  Ogun: { state: "Ogun", capital: "Abeokuta", governor: "Dapo Abiodun", officialUrl: "https://ogunstate.gov.ng", region: "South-West" },
  Ondo: { state: "Ondo", capital: "Akure", governor: "Lucky Aiyedatiwa", officialUrl: "https://ondostate.gov.ng", region: "South-West" },
  Osun: { state: "Osun", capital: "Osogbo", governor: "Ademola Adeleke", officialUrl: "https://osunstate.gov.ng", region: "South-West" },
  Oyo: { state: "Oyo", capital: "Ibadan", governor: "Seyi Makinde", officialUrl: "https://oyostate.gov.ng", region: "South-West" },
  Plateau: { state: "Plateau", capital: "Jos", governor: "Caleb Mutfwang", officialUrl: "https://plateaustate.gov.ng", region: "North-Central" },
  Rivers: { state: "Rivers", capital: "Port Harcourt", governor: "Siminalayi Fubara", officialUrl: "https://riversstate.gov.ng", region: "South-South" },
  Sokoto: { state: "Sokoto", capital: "Sokoto", governor: "Ahmad Aliyu", officialUrl: "https://sokotostate.gov.ng", region: "North-West" },
  Taraba: { state: "Taraba", capital: "Jalingo", governor: "Agbu Kefas", officialUrl: "https://tarabastate.gov.ng", region: "North-East" },
  Yobe: { state: "Yobe", capital: "Damaturu", governor: "Mai Mala Buni", officialUrl: "https://yobestate.gov.ng", region: "North-East" },
  Zamfara: { state: "Zamfara", capital: "Gusau", governor: "Dauda Lawal", officialUrl: "https://zamfarastate.gov.ng", region: "North-West" },
};

export function lookupStatePortal(rawState: string): NigeriaStateOfficialMeta | null {
  const clean = (rawState || "").replace(/\s+state$/i, "").trim().toLowerCase();
  if (!clean) return null;
  if (clean === "abuja" || clean === "fct" || clean === "fct abuja") return NIGERIA_STATE_PORTALS["FCT Abuja"];
  for (const [k, v] of Object.entries(NIGERIA_STATE_PORTALS)) {
    if (k.toLowerCase() === clean) return v;
  }
  return null;
}
